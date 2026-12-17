import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import request from 'supertest';
import { App } from 'supertest/types';
import {
  generateSessionToken,
  hashSessionToken,
} from '../src/auth/session-token';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './support/create-test-app';

// Every account created here uses this domain, so cleanup never touches other data.
const TEST_DOMAIN = '@admin-roles.e2e.test';

type Account = { id: number; publicId: string; token: string };

describe('Administration of accounts and roles (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let currentCgu: string;

  beforeAll(async () => {
    app = await createTestApp(200);
    prisma = app.get(PrismaService);
    currentCgu = app.get(ConfigService).get<string>('CGU_VERSION')!;
    // A fresh database may not have the roles of the fixtures.
    for (const name of [
      'admin',
      'moderator',
      'company_rep',
      'student',
      'mentor',
    ]) {
      await prisma.role.upsert({
        where: { name },
        create: { name },
        update: {},
      });
    }
  });

  afterEach(async () => {
    const ours = { email: { endsWith: TEST_DOMAIN } };
    // The audit trail does not cascade: remove it first.
    await prisma.audit_log.deleteMany({ where: { users: ours } });
    await prisma.users.deleteMany({ where: ours });
  });

  afterAll(async () => {
    await app.close();
  });

  const server = () => request(app.getHttpServer());
  const as = (account: Account | undefined, call: request.Test) =>
    account ? call.set('Authorization', `Bearer ${account.token}`) : call;

  // Creates an account with an open session, the current terms and some roles.
  const account = async (
    name: string,
    roles: string[] = [],
  ): Promise<Account> => {
    const token = generateSessionToken();
    const user = await prisma.users.create({
      data: {
        email: `${name}${TEST_DOMAIN}`,
        password_hash: 'not-used-by-these-tests',
        first_name: name,
        last_name: 'Test',
        user_cgu_acceptance: { create: { version: currentCgu } },
        user_session: {
          create: {
            token_hash: hashSessionToken(token),
            expires_at: new Date(Date.now() + 60_000),
          },
        },
        user_role: {
          create: roles.map((name) => ({ role: { connect: { name } } })),
        },
      },
    });
    return { id: user.id, publicId: user.public_id, token };
  };

  const grant = (by: Account | undefined, target: string, role: string) =>
    as(by, server().post(`/api/admin/users/${target}/roles`).send({ role }));

  const revoke = (by: Account | undefined, target: string, role: string) =>
    as(by, server().delete(`/api/admin/users/${target}/roles/${role}`));

  const rolesOf = async (id: number) =>
    (
      await prisma.user_role.findMany({
        where: { user_id: id },
        select: { role: { select: { name: true } } },
      })
    )
      .map((r) => r.role.name)
      .sort();

  describe('GET /api/admin/users', () => {
    it('lets an admin search accounts with their roles', async () => {
      const admin = await account('root', ['admin']);
      const ada = await account('ada', ['student']);

      const response = await as(
        admin,
        server().get(`/api/admin/users?q=ada${TEST_DOMAIN}`),
      ).expect(200);

      expect(response.body).toMatchObject({ page: 1, pageSize: 50, total: 1 });
      expect(response.body.items).toEqual([
        {
          id: ada.publicId,
          email: `ada${TEST_DOMAIN}`,
          firstName: 'ada',
          lastName: 'Test',
          roles: ['student'],
          isActive: true,
          createdAt: expect.any(String),
        },
      ]);
    });

    it('answers 403 to an account that is not admin', async () => {
      const moderator = await account('mod', ['moderator']);

      const response = await as(
        moderator,
        server().get('/api/admin/users'),
      ).expect(403);

      expect(response.body.message).toBe('This action needs the admin role');
    });

    it('answers 401 without a session', async () => {
      await server().get('/api/admin/users').expect(401);
    });
  });

  describe('granting and revoking roles', () => {
    it('grants a role, shows it and writes who, when, before and after', async () => {
      const admin = await account('root', ['admin']);
      const ada = await account('ada', ['student']);

      const response = await grant(admin, ada.publicId, 'moderator').expect(
        200,
      );

      expect(response.body.roles).toEqual(['moderator', 'student']);
      expect(await rolesOf(ada.id)).toEqual(['moderator', 'student']);
      const trail = await prisma.audit_log.findFirstOrThrow({
        where: { action: 'role.granted', entity_id: ada.id },
      });
      expect(trail).toMatchObject({
        user_id: admin.id,
        entity_type: 'users',
        payload: {
          role: 'moderator',
          before: ['student'],
          after: ['moderator', 'student'],
        },
      });
      expect(trail.created_at).toBeInstanceOf(Date);
    });

    it('revokes a role and writes it', async () => {
      const admin = await account('root', ['admin']);
      const ada = await account('ada', ['moderator', 'student']);

      const response = await revoke(admin, ada.publicId, 'moderator').expect(
        200,
      );

      expect(response.body.roles).toEqual(['student']);
      const trail = await prisma.audit_log.findFirstOrThrow({
        where: { action: 'role.revoked', entity_id: ada.id },
      });
      expect(trail.payload).toEqual({
        role: 'moderator',
        before: ['moderator', 'student'],
        after: ['student'],
      });
    });

    it('changes nothing and writes nothing when the role is already there', async () => {
      const admin = await account('root', ['admin']);
      const ada = await account('ada', ['moderator']);

      await grant(admin, ada.publicId, 'moderator').expect(200);

      expect(
        await prisma.audit_log.count({
          where: { entity_type: 'users', entity_id: ada.id },
        }),
      ).toBe(0);
    });

    it('refuses that an admin changes their own roles', async () => {
      const admin = await account('root', ['admin']);

      const granted = await grant(admin, admin.publicId, 'moderator').expect(
        403,
      );
      const revoked = await revoke(admin, admin.publicId, 'admin').expect(403);

      expect(granted.body.message).toBe('You cannot change your own roles');
      expect(revoked.body.message).toBe('You cannot change your own roles');
      expect(await rolesOf(admin.id)).toEqual(['admin']);
    });

    it('refuses an account that is not admin, even to give itself a role', async () => {
      const ada = await account('ada', ['moderator']);

      await grant(ada, ada.publicId, 'admin').expect(403);

      expect(await rolesOf(ada.id)).toEqual(['moderator']);
    });

    it.each([
      ['student', 'This role comes from the user’s own choice'],
      ['mentor', 'This role comes from the user’s own choice'],
      ['wizard', 'Unknown role'],
    ])('refuses to grant %s', async (role, message) => {
      const admin = await account('root', ['admin']);
      const ada = await account('ada');

      const response = await grant(admin, ada.publicId, role).expect(400);

      expect(response.body.message).toBe(message);
    });

    it('answers 404 for an unknown account', async () => {
      const admin = await account('root', ['admin']);

      const response = await grant(
        admin,
        '00000000-0000-4000-8000-000000000000',
        'moderator',
      ).expect(404);

      expect(response.body.message).toBe('Unknown account');
    });

    it('rejects a missing role in the body', async () => {
      const admin = await account('root', ['admin']);
      const ada = await account('ada');

      const response = await as(
        admin,
        server().post(`/api/admin/users/${ada.publicId}/roles`).send({}),
      ).expect(400);

      expect(response.body.message).toContain('role must be a string');
    });
  });
});
