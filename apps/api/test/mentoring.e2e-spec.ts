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
const TEST_DOMAIN = '@mentoring.e2e.test';

type Account = { id: number; publicId: string; token: string };

describe('Mentoring (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let currentCgu: string;

  beforeAll(async () => {
    app = await createTestApp(200);
    prisma = app.get(PrismaService);
    currentCgu = app.get(ConfigService).get<string>('CGU_VERSION')!;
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

  // Creates an account with an open session, which accepted the current terms.
  const account = async (
    name: string,
    lastName = 'Lovelace',
  ): Promise<Account> => {
    const token = generateSessionToken();
    const user = await prisma.users.create({
      data: {
        email: `${name}${TEST_DOMAIN}`,
        password_hash: 'not-used-by-these-tests',
        first_name: name,
        last_name: lastName,
        user_cgu_acceptance: { create: { version: currentCgu } },
        user_session: {
          create: {
            token_hash: hashSessionToken(token),
            expires_at: new Date(Date.now() + 60_000),
          },
        },
      },
    });
    return { id: user.id, publicId: user.public_id, token };
  };

  const student = async (name: string): Promise<Account> => {
    const a = await account(name);
    await as(a, server().post('/api/me/paths/student')).expect(200);
    return a;
  };

  const sheet = {
    headline: 'Backend and cloud careers',
    bio: 'Ten years of backend work; happy to help with internships.',
  };

  const putSheet = (a: Account | undefined, body: object) =>
    as(a, server().put('/api/me/mentor-profile').send(body));

  const mentor = async (
    name: string,
    body: object = sheet,
    lastName?: string,
  ): Promise<Account> => {
    const a = await account(name, lastName);
    await putSheet(a, body).expect(200);
    return a;
  };

  const listMentors = (a: Account, query = '') =>
    as(a, server().get(`/api/mentors${query}`));

  const sendRequest = (
    a: Account | undefined,
    mentorId: string,
    body: object = {},
  ) => as(a, server().post(`/api/mentors/${mentorId}/requests`).send(body));

  const myRequests = (a: Account) =>
    as(a, server().get('/api/me/mentoring-requests')).expect(200);

  const act = (a: Account, requestId: number, action: string) =>
    as(a, server().post(`/api/mentoring-requests/${requestId}/${action}`));

  describe('mentor sheet (FR-MEN-001)', () => {
    it('creates the sheet, gives the mentor role and shows it', async () => {
      const ada = await account('ada');

      const response = await putSheet(ada, sheet).expect(200);

      const expected = { ...sheet, isAvailable: true, maxMentees: null };
      expect(response.body).toEqual(expected);
      expect(
        (await as(ada, server().get('/api/me/mentor-profile')).expect(200))
          .body,
      ).toEqual(expected);
      const me = await as(ada, server().get('/api/auth/me')).expect(200);
      expect(me.body.roles).toContain('mentor');
    });

    it('updates the sheet and can pause it', async () => {
      const ada = await mentor('ada');

      const response = await putSheet(ada, {
        ...sheet,
        headline: 'Data careers',
        isAvailable: false,
        maxMentees: 3,
      }).expect(200);

      expect(response.body).toMatchObject({
        headline: 'Data careers',
        isAvailable: false,
        maxMentees: 3,
      });
    });

    it.each([
      ['a missing theme', { bio: sheet.bio }, 'headline should not be empty'],
      [
        'a blank description',
        { ...sheet, bio: '   ' },
        'bio should not be empty',
      ],
      [
        'a theme over 255 characters',
        { ...sheet, headline: 'x'.repeat(256) },
        'headline must be shorter than or equal to 255 characters',
      ],
      [
        'a description over 2000 characters',
        { ...sheet, bio: 'x'.repeat(2001) },
        'bio must be shorter than or equal to 2000 characters',
      ],
      [
        '0 mentees',
        { ...sheet, maxMentees: 0 },
        'maxMentees must not be less than 1',
      ],
      [
        'an unknown field',
        { ...sheet, userId: 1 },
        'property userId should not exist',
      ],
    ])('rejects %s', async (_case, body, message) => {
      const ada = await account('ada');

      const response = await putSheet(ada, body).expect(400);

      expect(response.body.message).toContain(message);
    });

    it('deletes the sheet and the mentor role', async () => {
      const ada = await mentor('ada');

      await as(ada, server().delete('/api/me/mentor-profile')).expect(204);

      await as(ada, server().get('/api/me/mentor-profile')).expect(404);
      const me = await as(ada, server().get('/api/auth/me')).expect(200);
      expect(me.body.roles).not.toContain('mentor');
    });

    it('answers 404 when there is no sheet', async () => {
      const ada = await account('ada');

      const response = await as(
        ada,
        server().get('/api/me/mentor-profile'),
      ).expect(404);

      expect(response.body.message).toBe('No mentor profile');
    });

    it('answers 401 without a session', async () => {
      await putSheet(undefined, sheet).expect(401);
    });
  });

  describe('finding mentors (FR-MEN-002)', () => {
    it('lists available mentors by name, without their e-mail', async () => {
      const zoe = await mentor('zoe', sheet, 'Zeller');
      const bob = await mentor('bob', sheet, 'Bernard');
      await mentor('paused', { ...sheet, isAvailable: false });
      const ada = await student('ada');

      const response = await listMentors(ada).expect(200);

      const ours = (response.body as { id: string }[]).filter((m) =>
        [zoe.publicId, bob.publicId].includes(m.id),
      );
      expect(ours).toEqual([
        { id: bob.publicId, firstName: 'bob', lastName: 'Bernard', ...sheet },
        { id: zoe.publicId, firstName: 'zoe', lastName: 'Zeller', ...sheet },
      ]);
      expect(JSON.stringify(response.body)).not.toContain(TEST_DOMAIN);
    });

    it('filters by a word of the theme or description', async () => {
      const data = await mentor('dan', {
        headline: 'Data science',
        bio: 'ML and statistics.',
      });
      const web = await mentor('wes', {
        headline: 'Web',
        bio: 'Frontend work.',
      });
      const ada = await student('ada');

      const response = await listMentors(ada, '?q=STATIST').expect(200);

      const ids = (response.body as { id: string }[]).map((m) => m.id);
      expect(ids).toContain(data.publicId);
      expect(ids).not.toContain(web.publicId);
    });

    it('hides a mentor who reached the maximum of mentees', async () => {
      const full = await mentor('full', { ...sheet, maxMentees: 1 });
      const ada = await student('ada');
      const sent = await sendRequest(ada, full.publicId).expect(201);
      await act(full, sent.body.id, 'accept').expect(200);
      const grace = await student('grace');

      const response = await listMentors(grace).expect(200);

      expect(
        (response.body as { id: string }[]).map((m) => m.id),
      ).not.toContain(full.publicId);
    });

    it('shows one available mentor, and 404 for a paused one', async () => {
      const bob = await mentor('bob');
      const paused = await mentor('paused', { ...sheet, isAvailable: false });
      const ada = await student('ada');

      const shown = await as(
        ada,
        server().get(`/api/mentors/${bob.publicId}`),
      ).expect(200);
      expect(shown.body).toMatchObject({ id: bob.publicId, ...sheet });

      const hidden = await as(
        ada,
        server().get(`/api/mentors/${paused.publicId}`),
      ).expect(404);
      expect(hidden.body.message).toBe('Unknown mentor');
    });
  });

  describe('mentoring requests (FR-MEN-003)', () => {
    it('lets a student send a request that both sides can follow', async () => {
      const bob = await mentor('bob');
      const ada = await student('ada');

      const sent = await sendRequest(ada, bob.publicId, {
        message: 'Could you help me find an internship?',
      }).expect(201);

      expect(sent.body).toMatchObject({
        status: 'pending',
        message: 'Could you help me find an internship?',
        mentor: { id: bob.publicId, firstName: 'bob', email: null },
        mentee: { id: ada.publicId, firstName: 'ada', email: null },
      });
      expect((await myRequests(ada)).body.sent).toHaveLength(1);
      expect((await myRequests(bob)).body.received).toEqual([sent.body]);
    });

    it('shares the e-mail addresses only once the mentor accepts', async () => {
      const bob = await mentor('bob');
      const ada = await student('ada');
      const sent = await sendRequest(ada, bob.publicId).expect(201);

      const accepted = await act(bob, sent.body.id, 'accept').expect(200);

      expect(accepted.body).toMatchObject({
        status: 'accepted',
        mentor: { email: `bob${TEST_DOMAIN}` },
        mentee: { email: `ada${TEST_DOMAIN}` },
      });
      expect(accepted.body.respondedAt).not.toBeNull();
    });

    it('lets the mentor decline and the student withdraw, and records both', async () => {
      const bob = await mentor('bob');
      const ada = await student('ada');
      const first = await sendRequest(ada, bob.publicId).expect(201);

      await act(bob, first.body.id, 'decline').expect(200);
      const second = await sendRequest(ada, bob.publicId).expect(201);
      const withdrawn = await act(ada, second.body.id, 'cancel').expect(200);

      expect(withdrawn.body.status).toBe('cancelled');
      const trail = await prisma.audit_log.findMany({
        where: {
          entity_type: 'mentoring_request',
          entity_id: { in: [first.body.id, second.body.id] },
        },
        orderBy: { id: 'asc' },
        select: { action: true, user_id: true },
      });
      expect(trail).toEqual([
        { action: 'mentoring_request.created', user_id: ada.id },
        { action: 'mentoring_request.declined', user_id: bob.id },
        { action: 'mentoring_request.created', user_id: ada.id },
        { action: 'mentoring_request.cancelled', user_id: ada.id },
      ]);
    });

    it.each([
      ['the student accepts their own request', 'mentee', 'accept'],
      ['the mentor withdraws the request', 'mentor', 'cancel'],
      ['someone else declines', 'other', 'decline'],
    ])('answers 404 when %s', async (_case, who, action) => {
      const bob = await mentor('bob');
      const ada = await student('ada');
      const eve = await student('eve');
      const sent = await sendRequest(ada, bob.publicId).expect(201);
      const actor = { mentee: ada, mentor: bob, other: eve }[who]!;

      const response = await act(actor, sent.body.id, action).expect(404);

      expect(response.body.message).toBe('Unknown mentoring request');
    });

    it('answers 404 for an id too large for the database', async () => {
      const bob = await mentor('bob');

      const response = await act(bob, 99_999_999_999, 'accept').expect(404);

      expect(response.body.message).toBe('Unknown mentoring request');
    });

    it('answers 409 on a request that is no longer pending', async () => {
      const bob = await mentor('bob');
      const ada = await student('ada');
      const sent = await sendRequest(ada, bob.publicId).expect(201);
      await act(bob, sent.body.id, 'decline').expect(200);

      const response = await act(bob, sent.body.id, 'accept').expect(409);

      expect(response.body.message).toBe('This request is no longer pending');
    });

    it('refuses a second open request to the same mentor', async () => {
      const bob = await mentor('bob');
      const ada = await student('ada');
      await sendRequest(ada, bob.publicId).expect(201);

      const response = await sendRequest(ada, bob.publicId).expect(409);

      expect(response.body.message).toBe(
        'You already have an open request with this mentor',
      );
    });

    it('refuses a paused mentor and one who is full', async () => {
      const paused = await mentor('paused', { ...sheet, isAvailable: false });
      const full = await mentor('full', { ...sheet, maxMentees: 1 });
      const ada = await student('ada');
      const first = await sendRequest(ada, full.publicId).expect(201);
      await act(full, first.body.id, 'accept').expect(200);
      const grace = await student('grace');

      expect(
        (await sendRequest(grace, paused.publicId).expect(404)).body.message,
      ).toBe('Unknown mentor');
      expect(
        (await sendRequest(grace, full.publicId).expect(409)).body.message,
      ).toBe('This mentor does not take new mentees');
    });

    it('refuses a request to oneself and from a non-student', async () => {
      const bob = await mentor('bob');
      await as(bob, server().post('/api/me/paths/student')).expect(200);
      const notStudent = await account('nina');

      expect(
        (await sendRequest(bob, bob.publicId).expect(400)).body.message,
      ).toBe('You cannot request yourself');
      expect(
        (await sendRequest(notStudent, bob.publicId).expect(403)).body.message,
      ).toBe('Only students can request mentoring');
    });

    it('rejects a message over 1000 characters', async () => {
      const bob = await mentor('bob');
      const ada = await student('ada');

      const response = await sendRequest(ada, bob.publicId, {
        message: 'x'.repeat(1001),
      }).expect(400);

      expect(response.body.message).toContain(
        'message must be shorter than or equal to 1000 characters',
      );
    });

    it('answers 401 without a session', async () => {
      const bob = await mentor('bob');

      await sendRequest(undefined, bob.publicId).expect(401);
    });
  });
});
