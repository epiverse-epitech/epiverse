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
});
