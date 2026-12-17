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
const TEST_DOMAIN = '@student-profile.e2e.test';

describe('Student profile (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let currentCgu: string;

  beforeAll(async () => {
    app = await createTestApp(100);
    prisma = app.get(PrismaService);
    currentCgu = app.get(ConfigService).get<string>('CGU_VERSION')!;
  });

  afterEach(async () => {
    // Deleting the accounts also deletes their sessions, roles and profiles.
    await prisma.users.deleteMany({
      where: { email: { endsWith: TEST_DOMAIN } },
    });
  });

  afterAll(async () => {
    await app.close();
  });

  // Creates an account with an open session, which accepted the current terms.
  const accountWithSession = async (name: string): Promise<string> => {
    const token = generateSessionToken();
    await prisma.users.create({
      data: {
        email: `${name}${TEST_DOMAIN}`,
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

  const chooseStudentPath = (token: string) =>
    request(app.getHttpServer())
      .post('/api/me/paths/student')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

  const getProfile = (token?: string) => {
    const call = request(app.getHttpServer()).get('/api/me/student-profile');
    return token ? call.set('Authorization', `Bearer ${token}`) : call;
  };

  const patchProfile = (body: object, token?: string) => {
    const call = request(app.getHttpServer())
      .patch('/api/me/student-profile')
      .send(body);
    return token ? call.set('Authorization', `Bearer ${token}`) : call;
  };

  const studentWithSession = async (name: string): Promise<string> => {
    const token = await accountWithSession(name);
    await chooseStudentPath(token);
    return token;
  };

  describe('GET /api/me/student-profile', () => {
    it('returns the empty profile created with the student path', async () => {
      const token = await accountWithSession('ada');
      await chooseStudentPath(token);

      const response = await getProfile(token).expect(200);

      expect(response.body).toEqual({
        yearLevel: null,
        graduationYear: null,
        city: null,
        bio: null,
        school: null,
        program: null,
        visibility: 'private',
      });
    });

    it('answers 404 when the student path was not chosen', async () => {
      const token = await accountWithSession('ada');

      const response = await getProfile(token).expect(404);

      expect(response.body.message).toBe(
        'No student profile: choose the student path first',
      );
    });

    it('answers 401 without a session', async () => {
      await getProfile().expect(401);
    });
  });

  describe('PATCH /api/me/student-profile', () => {
    it('saves the given fields and keeps the others', async () => {
      const token = await studentWithSession('ada');
      await patchProfile({ city: 'Paris', bio: 'Analyste' }, token).expect(200);

      const response = await patchProfile(
        { yearLevel: 3, graduationYear: 2027, city: '  Lyon  ' },
        token,
      ).expect(200);

      const expected = {
        yearLevel: 3,
        graduationYear: 2027,
        city: 'Lyon',
        bio: 'Analyste',
        school: null,
        program: null,
        visibility: 'private',
      };
      expect(response.body).toEqual(expected);
      expect((await getProfile(token).expect(200)).body).toEqual(expected);
    });

    it('clears a field sent as null or as blank text', async () => {
      const token = await studentWithSession('ada');
      await patchProfile({ yearLevel: 2, city: 'Lyon' }, token).expect(200);

      const response = await patchProfile(
        { yearLevel: null, city: '   ' },
        token,
      ).expect(200);

      expect(response.body).toMatchObject({ yearLevel: null, city: null });
    });

    it.each([
      [
        'a year level of 0',
        { yearLevel: 0 },
        'yearLevel must not be less than 1',
      ],
      [
        'a year level of 9',
        { yearLevel: 9 },
        'yearLevel must not be greater than 8',
      ],
      [
        'a decimal year level',
        { yearLevel: 2.5 },
        'yearLevel must be an integer number',
      ],
      [
        'a graduation year before 2000',
        { graduationYear: 1999 },
        'graduationYear must not be less than 2000',
      ],
      [
        'a graduation year sent as text',
        { graduationYear: '2027' },
        'graduationYear must be an integer number',
      ],
      [
        'a city over 100 characters',
        { city: 'x'.repeat(101) },
        'city must be shorter than or equal to 100 characters',
      ],
      [
        'a bio over 2000 characters',
        { bio: 'x'.repeat(2001) },
        'bio must be shorter than or equal to 2000 characters',
      ],
      ['an unknown field', { userId: 1 }, 'property userId should not exist'],
    ])('rejects %s and changes nothing', async (_case, body, message) => {
      const token = await studentWithSession('ada');
      await patchProfile({ city: 'Lyon' }, token).expect(200);

      const response = await patchProfile(body, token).expect(400);

      expect(response.body.message).toContain(message);
      expect((await getProfile(token).expect(200)).body.city).toBe('Lyon');
    });

    it('answers 404 when the student path was not chosen', async () => {
      const token = await accountWithSession('ada');

      const response = await patchProfile({ city: 'Lyon' }, token).expect(404);

      expect(response.body.message).toBe(
        'No student profile: choose the student path first',
      );
    });

    it('answers 401 without a session', async () => {
      await patchProfile({ city: 'Lyon' }).expect(401);
    });
  });
});
