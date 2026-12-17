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

// Schools, accounts and programs created here use these markers, so cleanup
// never touches other data.
const SCHOOL_DOMAIN = 'schools.e2e.test';
const OTHER_DOMAIN = 'other-schools.e2e.test';
const NAME_PREFIX = 'E2E School ';

type School = { id: number; publicId: string; name: string };
type Program = { publicId: string; name: string };

describe('Schools and programs (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let currentCgu: string;
  let lyon: School;
  let paris: School;
  let bachelor: Program;
  let msc: Program;
  let closed: Program;
  let parisProgram: Program;

  beforeAll(async () => {
    app = await createTestApp(100);
    prisma = app.get(PrismaService);
    currentCgu = app.get(ConfigService).get<string>('CGU_VERSION')!;
  });

  const createSchool = async (
    name: string,
    domain: string,
  ): Promise<School> => {
    const organisation = await prisma.organisation.create({
      data: {
        type: 'school',
        name: `${NAME_PREFIX}${name}`,
        school: { create: { domain } },
      },
    });
    return {
      id: organisation.id,
      publicId: organisation.public_id,
      name: organisation.name,
    };
  };

  const createProgram = async (
    school: School,
    name: string,
    isActive = true,
  ): Promise<Program> => {
    const program = await prisma.program.create({
      data: { school_id: school.id, name, is_active: isActive },
    });
    return { publicId: program.public_id, name: program.name };
  };

  beforeEach(async () => {
    lyon = await createSchool('Lyon', SCHOOL_DOMAIN);
    paris = await createSchool('Paris', `paris.${SCHOOL_DOMAIN}`);
    msc = await createProgram(lyon, 'MSc Pro');
    bachelor = await createProgram(lyon, 'Bachelor');
    closed = await createProgram(lyon, 'Old program', false);
    parisProgram = await createProgram(paris, 'Programme Grande École');
  });

  afterEach(async () => {
    await prisma.users.deleteMany({
      where: {
        OR: [
          { email: { endsWith: `@${SCHOOL_DOMAIN}` } },
          { email: { endsWith: `@paris.${SCHOOL_DOMAIN}` } },
          { email: { endsWith: `@${OTHER_DOMAIN}` } },
        ],
      },
    });
    // Deleting the organisations also deletes their schools and programs.
    await prisma.organisation.deleteMany({
      where: { name: { startsWith: NAME_PREFIX } },
    });
  });

  afterAll(async () => {
    await app.close();
  });

  // Creates an account with an open session, which accepted the current terms.
  const accountWithSession = async (
    email: string,
    emailVerified = false,
  ): Promise<string> => {
    const token = generateSessionToken();
    await prisma.users.create({
      data: {
        email,
        email_verified_at: emailVerified ? new Date() : null,
        password_hash: 'not-used-by-these-tests',
        first_name: 'Ada',
        last_name: 'Lovelace',
        user_cgu_acceptance: { create: { version: currentCgu } },
        user_session: {
          create: {
            token_hash: hashSessionToken(token),
            expires_at: new Date(Date.now() + 60_000),
          },
        },
      },
    });
    return token;
  };

  const as = (token: string | undefined, call: request.Test) =>
    token ? call.set('Authorization', `Bearer ${token}`) : call;

  const server = () => request(app.getHttpServer());

  const studentOf = async (
    email: string,
    emailVerified = false,
  ): Promise<string> => {
    const token = await accountWithSession(email, emailVerified);
    await as(token, server().post('/api/me/paths/student')).expect(200);
    return token;
  };

  const profile = (token: string) =>
    as(token, server().get('/api/me/student-profile')).expect(200);

  const patchProfile = (token: string, body: object) =>
    as(token, server().patch('/api/me/student-profile').send(body));

  describe('GET /api/schools', () => {
    it('lists the schools by name, with their public id', async () => {
      const token = await accountWithSession(`ada@${OTHER_DOMAIN}`);

      const response = await as(token, server().get('/api/schools')).expect(
        200,
      );

      const ours = (response.body as { name: string }[]).filter((s) =>
        s.name.startsWith(NAME_PREFIX),
      );
      expect(ours).toEqual([
        { id: lyon.publicId, name: lyon.name },
        { id: paris.publicId, name: paris.name },
      ]);
    });

    it('answers 401 without a session', async () => {
      await server().get('/api/schools').expect(401);
    });
  });

  describe('GET /api/schools/:id/programs', () => {
    it('lists the open programs of the school, by name', async () => {
      const token = await accountWithSession(`ada@${OTHER_DOMAIN}`);

      const response = await as(
        token,
        server().get(`/api/schools/${lyon.publicId}/programs`),
      ).expect(200);

      expect(response.body).toEqual([
        { id: bachelor.publicId, name: 'Bachelor' },
        { id: msc.publicId, name: 'MSc Pro' },
      ]);
    });

    it('answers 404 for an unknown school', async () => {
      const token = await accountWithSession(`ada@${OTHER_DOMAIN}`);

      const response = await as(
        token,
        server().get(
          '/api/schools/00000000-0000-4000-8000-000000000000/programs',
        ),
      ).expect(404);

      expect(response.body.message).toBe('Unknown school');
    });

    it('answers 400 for an id that is not a UUID', async () => {
      const token = await accountWithSession(`ada@${OTHER_DOMAIN}`);

      await as(token, server().get('/api/schools/12/programs')).expect(400);
    });
  });

  describe('school membership', () => {
    it('attaches the student to the school of the e-mail domain', async () => {
      const token = await studentOf(`ada@${SCHOOL_DOMAIN}`);

      expect((await profile(token)).body).toMatchObject({
        school: { id: lyon.publicId, name: lyon.name, verified: false },
        program: null,
      });
    });

    it('matches the whole domain, not its end', async () => {
      const token = await studentOf(`grace@paris.${SCHOOL_DOMAIN}`);

      expect((await profile(token)).body.school.id).toBe(paris.publicId);
    });

    it('marks the membership verified once the e-mail is verified', async () => {
      const token = await studentOf(`ada@${SCHOOL_DOMAIN}`, true);

      expect((await profile(token)).body.school.verified).toBe(true);
    });

    it('leaves the school empty when no school has the domain', async () => {
      const token = await studentOf(`ada@${OTHER_DOMAIN}`);

      expect((await profile(token)).body).toMatchObject({
        school: null,
        program: null,
      });
    });
  });

  describe('choosing a program (PATCH /api/me/student-profile)', () => {
    it('saves an open program of the own school, and clears it with null', async () => {
      const token = await studentOf(`ada@${SCHOOL_DOMAIN}`);

      const saved = await patchProfile(token, {
        programId: msc.publicId,
      }).expect(200);
      expect(saved.body.program).toEqual({ id: msc.publicId, name: 'MSc Pro' });

      const cleared = await patchProfile(token, { programId: null }).expect(
        200,
      );
      expect(cleared.body.program).toBeNull();
    });

    it.each([
      [
        'a program of another school',
        () => parisProgram.publicId,
        'This program does not belong to your school',
      ],
      ['a closed program', () => closed.publicId, 'This program is not open'],
      [
        'an unknown program',
        () => '00000000-0000-4000-8000-000000000000',
        'Unknown program',
      ],
    ])('rejects %s and changes nothing', async (_case, programId, message) => {
      const token = await studentOf(`ada@${SCHOOL_DOMAIN}`);
      await patchProfile(token, { programId: bachelor.publicId }).expect(200);

      const response = await patchProfile(token, {
        programId: programId(),
        city: 'Lyon',
      }).expect(400);

      expect(response.body.message).toBe(message);
      expect((await profile(token)).body).toMatchObject({
        program: { id: bachelor.publicId },
        city: null,
      });
    });

    it('rejects a program when the account has no school', async () => {
      const token = await studentOf(`ada@${OTHER_DOMAIN}`);

      const response = await patchProfile(token, {
        programId: msc.publicId,
      }).expect(400);

      expect(response.body.message).toBe(
        'Your account is not attached to a school',
      );
    });

    it('rejects a program id that is not a UUID', async () => {
      const token = await studentOf(`ada@${SCHOOL_DOMAIN}`);

      const response = await patchProfile(token, { programId: 12 }).expect(400);

      expect(response.body.message).toContain('programId must be a UUID');
    });
  });
});
