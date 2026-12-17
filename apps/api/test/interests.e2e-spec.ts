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

// Accounts and interests created here use these markers, so cleanup never
// touches other data.
const TEST_DOMAIN = '@interests.e2e.test';
const LABEL_PREFIX = 'e2e-interest-';

describe('Interests (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let currentCgu: string;
  let music: number;
  let robotics: number;

  beforeAll(async () => {
    app = await createTestApp(100);
    prisma = app.get(PrismaService);
    currentCgu = app.get(ConfigService).get<string>('CGU_VERSION')!;
  });

  beforeEach(async () => {
    music = (
      await prisma.interest.create({ data: { label: `${LABEL_PREFIX}music` } })
    ).id;
    robotics = (
      await prisma.interest.create({
        data: { label: `${LABEL_PREFIX}robotics` },
      })
    ).id;
  });

  afterEach(async () => {
    // Deleting the accounts and interests also deletes the links between them.
    await prisma.users.deleteMany({
      where: { email: { endsWith: TEST_DOMAIN } },
    });
    await prisma.interest.deleteMany({
      where: { label: { startsWith: LABEL_PREFIX } },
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

  const as = (token: string | undefined, call: request.Test) =>
    token ? call.set('Authorization', `Bearer ${token}`) : call;

  const listInterests = (token?: string) =>
    as(token, request(app.getHttpServer()).get('/api/interests'));

  const myInterests = (token?: string) =>
    as(token, request(app.getHttpServer()).get('/api/me/interests'));

  const setMyInterests = (body: object, token?: string) =>
    as(token, request(app.getHttpServer()).put('/api/me/interests').send(body));

  describe('GET /api/interests', () => {
    it('lists the interests one can choose, sorted by label', async () => {
      const token = await accountWithSession('ada');

      const response = await listInterests(token).expect(200);

      const ours = (response.body as { id: number; label: string }[]).filter(
        (i) => i.label.startsWith(LABEL_PREFIX),
      );
      expect(ours).toEqual([
        { id: music, label: `${LABEL_PREFIX}music` },
        { id: robotics, label: `${LABEL_PREFIX}robotics` },
      ]);
    });

    it('answers 401 without a session', async () => {
      await listInterests().expect(401);
    });
  });

  describe('/api/me/interests', () => {
    it('starts empty', async () => {
      const token = await accountWithSession('ada');

      expect((await myInterests(token).expect(200)).body).toEqual([]);
    });

    it('replaces the chosen interests and shows them', async () => {
      const token = await accountWithSession('ada');
      await setMyInterests({ interestIds: [music] }, token).expect(200);

      const response = await setMyInterests(
        { interestIds: [robotics, music] },
        token,
      ).expect(200);

      const expected = [
        { id: music, label: `${LABEL_PREFIX}music` },
        { id: robotics, label: `${LABEL_PREFIX}robotics` },
      ];
      expect(response.body).toEqual(expected);
      expect((await myInterests(token).expect(200)).body).toEqual(expected);
    });

    it('clears them with an empty list', async () => {
      const token = await accountWithSession('ada');
      await setMyInterests({ interestIds: [music] }, token).expect(200);

      await setMyInterests({ interestIds: [] }, token).expect(200);

      expect((await myInterests(token).expect(200)).body).toEqual([]);
    });

    it('keeps the interests of each account apart', async () => {
      const ada = await accountWithSession('ada');
      const grace = await accountWithSession('grace');
      await setMyInterests({ interestIds: [music] }, ada).expect(200);

      expect((await myInterests(grace).expect(200)).body).toEqual([]);
    });

    it('rejects an interest that does not exist and changes nothing', async () => {
      const token = await accountWithSession('ada');
      await setMyInterests({ interestIds: [music] }, token).expect(200);

      const response = await setMyInterests(
        { interestIds: [robotics, 2_000_000_000] },
        token,
      ).expect(400);

      expect(response.body.message).toBe('Unknown interest: 2000000000');
      expect((await myInterests(token).expect(200)).body).toEqual([
        { id: music, label: `${LABEL_PREFIX}music` },
      ]);
    });

    it.each([
      ['a missing list', {}, 'interestIds must be an array'],
      [
        'a list with text',
        { interestIds: ['1'] },
        'each value in interestIds must be an integer number',
      ],
      [
        'the same interest twice',
        { interestIds: [1, 1] },
        "All interestIds's elements must be unique",
      ],
      [
        'more than 20 interests',
        { interestIds: Array.from({ length: 21 }, (_, i) => i + 1) },
        'interestIds must contain no more than 20 elements',
      ],
      [
        'an id too large for the database',
        { interestIds: [3_000_000_000] },
        'each value in interestIds must not be greater than 2147483647',
      ],
    ])('rejects %s', async (_case, body, message) => {
      const token = await accountWithSession('ada');

      const response = await setMyInterests(body, token).expect(400);

      expect(response.body.message).toContain(message);
    });

    it('answers 401 without a session', async () => {
      await myInterests().expect(401);
      await setMyInterests({ interestIds: [] }).expect(401);
    });
  });
});
