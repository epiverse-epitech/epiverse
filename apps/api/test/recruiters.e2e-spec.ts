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

// Companies and accounts created here use these markers, so cleanup never
// touches other data.
const COMPANY_DOMAIN = 'recruiters.e2e.test';
const OTHER_DOMAIN = 'other-recruiters.e2e.test';
const NAME_PREFIX = 'E2E Company ';

type Account = { id: number; publicId: string; token: string };
type Company = { id: number; publicId: string; name: string };

describe('Recruiter accounts (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let currentCgu: string;
  let acme: Company;

  beforeAll(async () => {
    app = await createTestApp(200);
    prisma = app.get(PrismaService);
    currentCgu = app.get(ConfigService).get<string>('CGU_VERSION')!;
    for (const name of ['admin', 'company_rep']) {
      await prisma.role.upsert({
        where: { name },
        create: { name },
        update: {},
      });
    }
  });

  beforeEach(async () => {
    const organisation = await prisma.organisation.create({
      data: {
        type: 'company',
        name: `${NAME_PREFIX}Acme`,
        company: { create: { domain: COMPANY_DOMAIN } },
      },
    });
    acme = {
      id: organisation.id,
      publicId: organisation.public_id,
      name: organisation.name,
    };
  });

  afterEach(async () => {
    const ours = {
      OR: [
        { email: { endsWith: `@${COMPANY_DOMAIN}` } },
        { email: { endsWith: `@${OTHER_DOMAIN}` } },
      ],
    };
    await prisma.audit_log.deleteMany({ where: { users: ours } });
    await prisma.users.deleteMany({ where: ours });
    await prisma.organisation.deleteMany({
      where: { name: { startsWith: NAME_PREFIX } },
    });
  });

  afterAll(async () => {
    await app.close();
  });

  const server = () => request(app.getHttpServer());
  const as = (account: Account | undefined, call: request.Test) =>
    account ? call.set('Authorization', `Bearer ${account.token}`) : call;

  // E-mail verified unless told otherwise.
  const account = async (
    email: string,
    roles: string[] = [],
    verified = true,
  ): Promise<Account> => {
    const token = generateSessionToken();
    const user = await prisma.users.create({
      data: {
        email,
        email_verified_at: verified ? new Date() : null,
        password_hash: 'not-used-by-these-tests',
        first_name: 'Grace',
        last_name: 'Hopper',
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

  const admin = () => account(`root@${OTHER_DOMAIN}`, ['admin']);

  const askRecruiter = (a: Account | undefined, companyId: string) =>
    as(a, server().post('/api/me/paths/recruiter').send({ companyId }));

  const myRequest = (a: Account) =>
    as(a, server().get('/api/me/paths/recruiter')).expect(200);

  const decide = (by: Account, userId: string, decision: string) =>
    as(
      by,
      server().post(`/api/admin/recruiter-requests/${userId}/${decision}`),
    );

  const rolesOf = async (id: number) =>
    (
      await prisma.user_role.findMany({
        where: { user_id: id },
        select: { role: { select: { name: true } } },
      })
    ).map((r) => r.role.name);

  it('lists the companies one can choose', async () => {
    const grace = await account(`grace@${COMPANY_DOMAIN}`);

    const response = await as(grace, server().get('/api/companies')).expect(
      200,
    );

    expect(response.body).toContainEqual({
      id: acme.publicId,
      name: acme.name,
    });
  });

  it('records a pending request without giving the recruiter role', async () => {
    const grace = await account(`grace@${COMPANY_DOMAIN}`);

    const response = await askRecruiter(grace, acme.publicId).expect(200);

    const pending = {
      status: 'pending',
      company: { id: acme.publicId, name: acme.name },
    };
    expect(response.body).toEqual(pending);
    expect((await myRequest(grace)).body).toEqual(pending);
    expect(await rolesOf(grace.id)).toEqual([]);
    expect(
      await prisma.audit_log.count({
        where: { action: 'recruiter.requested', user_id: grace.id },
      }),
    ).toBe(1);
  });

  it('shows no request by default', async () => {
    const grace = await account(`grace@${COMPANY_DOMAIN}`);

    expect((await myRequest(grace)).body).toEqual({
      status: 'none',
      company: null,
    });
  });

  it('lets an admin see and approve the request, with an audit entry', async () => {
    const root = await admin();
    const grace = await account(`grace@${COMPANY_DOMAIN}`);
    await askRecruiter(grace, acme.publicId).expect(200);

    const list = await as(
      root,
      server().get('/api/admin/recruiter-requests'),
    ).expect(200);
    expect(list.body).toContainEqual({
      user: {
        id: grace.publicId,
        email: `grace@${COMPANY_DOMAIN}`,
        firstName: 'Grace',
        lastName: 'Hopper',
      },
      company: { id: acme.publicId, name: acme.name },
    });

    await decide(root, grace.publicId, 'approve').expect(200);

    expect(await rolesOf(grace.id)).toEqual(['company_rep']);
    expect((await myRequest(grace)).body.status).toBe('approved');
    const trail = await prisma.audit_log.findFirstOrThrow({
      where: { action: 'recruiter.approved', entity_id: grace.id },
    });
    expect(trail).toMatchObject({
      user_id: root.id,
      payload: { companyId: acme.publicId, before: [], after: ['company_rep'] },
    });
  });

  it('lets an admin reject the request, which detaches the company', async () => {
    const root = await admin();
    const grace = await account(`grace@${COMPANY_DOMAIN}`);
    await askRecruiter(grace, acme.publicId).expect(200);

    await decide(root, grace.publicId, 'reject').expect(200);

    expect((await myRequest(grace)).body).toEqual({
      status: 'none',
      company: null,
    });
    expect(await rolesOf(grace.id)).toEqual([]);
    expect(
      await prisma.audit_log.count({
        where: { action: 'recruiter.rejected', entity_id: grace.id },
      }),
    ).toBe(1);
  });

  it('refuses an e-mail address outside the domain of the company', async () => {
    const eve = await account(`eve@${OTHER_DOMAIN}`);

    const response = await askRecruiter(eve, acme.publicId).expect(400);

    expect(response.body.message).toBe(
      'Your e-mail address does not belong to this company',
    );
  });

  it('refuses an account whose e-mail address is not verified', async () => {
    const grace = await account(`grace@${COMPANY_DOMAIN}`, [], false);

    const response = await askRecruiter(grace, acme.publicId).expect(403);

    expect(response.body.message).toBe('Verify your e-mail address first');
    expect((await myRequest(grace)).body.status).toBe('none');
  });

  it('refuses an unknown company', async () => {
    const grace = await account(`grace@${COMPANY_DOMAIN}`);

    const response = await askRecruiter(
      grace,
      '00000000-0000-4000-8000-000000000000',
    ).expect(400);

    expect(response.body.message).toBe('Unknown company');
  });

  it('refuses a second request while one is pending or approved', async () => {
    const root = await admin();
    const grace = await account(`grace@${COMPANY_DOMAIN}`);
    await askRecruiter(grace, acme.publicId).expect(200);

    const pending = await askRecruiter(grace, acme.publicId).expect(409);
    await decide(root, grace.publicId, 'approve').expect(200);
    const approved = await askRecruiter(grace, acme.publicId).expect(409);

    expect(pending.body.message).toBe(
      'A recruiter request already exists for this account',
    );
    expect(approved.body.message).toBe(
      'A recruiter request already exists for this account',
    );
  });

  it('answers 404 when deciding on an account without a pending request', async () => {
    const root = await admin();
    const grace = await account(`grace@${COMPANY_DOMAIN}`);

    const response = await decide(root, grace.publicId, 'approve').expect(404);

    expect(response.body.message).toBe(
      'No pending recruiter request for this account',
    );
  });

  it('keeps the decisions to admins, and refuses one’s own request', async () => {
    const grace = await account(`grace@${COMPANY_DOMAIN}`);
    const root = await account(`boss@${COMPANY_DOMAIN}`, ['admin']);
    await askRecruiter(grace, acme.publicId).expect(200);
    await askRecruiter(root, acme.publicId).expect(200);

    await as(grace, server().get('/api/admin/recruiter-requests')).expect(403);
    await decide(grace, grace.publicId, 'approve').expect(403);
    const own = await decide(root, root.publicId, 'approve').expect(403);

    expect(own.body.message).toBe('You cannot change your own roles');
    expect(await rolesOf(grace.id)).toEqual([]);
  });

  it('refuses that the admin route gives company_rep to an account without company', async () => {
    const root = await admin();
    const grace = await account(`grace@${COMPANY_DOMAIN}`);

    const response = await as(
      root,
      server()
        .post(`/api/admin/users/${grace.publicId}/roles`)
        .send({ role: 'company_rep' }),
    ).expect(400);

    expect(response.body.message).toBe(
      'company_rep is given by approving a recruiter request',
    );
  });

  it('answers 401 without a session', async () => {
    await askRecruiter(undefined, acme.publicId).expect(401);
  });
});
