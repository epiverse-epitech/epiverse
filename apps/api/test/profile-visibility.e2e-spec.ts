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

// Schools and accounts created here use these markers, so cleanup never
// touches other data.
const LYON = 'lyon.visibility.e2e.test';
const PARIS = 'paris.visibility.e2e.test';
const NAME_PREFIX = 'E2E Visibility ';

type Account = { publicId: string; token: string };

describe('Profile visibility (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let currentCgu: string;

  beforeAll(async () => {
    app = await createTestApp(200);
    prisma = app.get(PrismaService);
    currentCgu = app.get(ConfigService).get<string>('CGU_VERSION')!;
  });

  beforeEach(async () => {
    for (const [name, domain] of [
      ['Lyon', LYON],
      ['Paris', PARIS],
    ]) {
      await prisma.organisation.create({
        data: {
          type: 'school',
          name: `${NAME_PREFIX}${name}`,
          school: { create: { domain } },
        },
      });
    }
  });

  afterEach(async () => {
    await prisma.users.deleteMany({
      where: {
        OR: [
          { email: { endsWith: `@${LYON}` } },
          { email: { endsWith: `@${PARIS}` } },
        ],
      },
    });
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

  // A student of the school of the e-mail domain, e-mail verified unless told.
  const student = async (
    email: string,
    { verified = true, path = true } = {},
  ): Promise<Account> => {
    const token = generateSessionToken();
    const user = await prisma.users.create({
      data: {
        email,
        email_verified_at: verified ? new Date() : null,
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
    const account = { publicId: user.public_id, token };
    if (path) {
      await as(account, server().post('/api/me/paths/student')).expect(200);
    }
    return account;
  };

  const setVisibility = (a: Account, visibility: unknown) =>
    as(
      a,
      server()
        .patch('/api/me/student-profile')
        .send({ visibility, city: 'Lyon' }),
    );

  const view = (viewer: Account | undefined, target: Account) =>
    as(viewer, server().get(`/api/students/${target.publicId}`));

  it('is private by default and the owner can change it', async () => {
    const ada = await student(`ada@${LYON}`);

    const own = await as(ada, server().get('/api/me/student-profile')).expect(
      200,
    );
    expect(own.body.visibility).toBe('private');

    const saved = await setVisibility(ada, 'school').expect(200);
    expect(saved.body.visibility).toBe('school');
  });

  it('rejects an unknown visibility', async () => {
    const ada = await student(`ada@${LYON}`);

    const response = await setVisibility(ada, 'friends').expect(400);

    expect(response.body.message).toContain(
      'visibility must be one of the following values: public, school, private',
    );
  });

  it('hides a private profile from everyone else, like an unknown one', async () => {
    const ada = await student(`ada@${LYON}`);
    const grace = await student(`grace@${LYON}`);

    const hidden = await view(grace, ada).expect(404);
    const unknown = await as(
      grace,
      server().get('/api/students/00000000-0000-4000-8000-000000000000'),
    ).expect(404);

    expect(hidden.body.message).toBe('Unknown student');
    expect(unknown.body.message).toBe('Unknown student');
  });

  it('always shows the owner their own profile', async () => {
    const ada = await student(`ada@${LYON}`);

    await view(ada, ada).expect(200);
  });

  it('shows a public profile to any logged-in user, without the e-mail', async () => {
    const ada = await student(`ada@${LYON}`);
    const paul = await student(`paul@${PARIS}`);
    await setVisibility(ada, 'public').expect(200);

    const response = await view(paul, ada).expect(200);

    expect(response.body).toEqual({
      id: ada.publicId,
      firstName: 'Ada',
      lastName: 'Lovelace',
      yearLevel: null,
      graduationYear: null,
      city: 'Lyon',
      bio: null,
      school: { id: expect.any(String), name: `${NAME_PREFIX}Lyon` },
      program: null,
      interests: [],
    });
    expect(JSON.stringify(response.body)).not.toContain('@');
  });

  it('shows a school profile only to verified members of the same school', async () => {
    const ada = await student(`ada@${LYON}`);
    const grace = await student(`grace@${LYON}`);
    const unverified = await student(`eve@${LYON}`, { verified: false });
    const paul = await student(`paul@${PARIS}`);
    await setVisibility(ada, 'school').expect(200);

    await view(grace, ada).expect(200);
    await view(unverified, ada).expect(404);
    await view(paul, ada).expect(404);
  });

  it('answers 404 for an account that is not a student', async () => {
    const nina = await student(`nina@${LYON}`, { path: false });
    const grace = await student(`grace@${LYON}`);
    await prisma.users.updateMany({
      where: { public_id: nina.publicId },
      data: { visibility: 'public' },
    });

    await view(grace, nina).expect(404);
  });

  it('answers 400 for an id that is not a UUID, and 401 without a session', async () => {
    const ada = await student(`ada@${LYON}`);

    await as(ada, server().get('/api/students/12')).expect(400);
    await view(undefined, ada).expect(401);
  });
});
