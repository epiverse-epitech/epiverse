import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { App } from 'supertest/types';
import { event_status } from '../src/generated/prisma/client';
import {
  generateSessionToken,
  hashSessionToken,
} from '../src/auth/session-token';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './support/create-test-app';

// Every row created here carries one of these markers, so cleanup never
// touches other data.
const TEST_DOMAIN = '@events.e2e.test';
const TEST_ROLE = 'e2e_events_organiser';
const WORKSHOP = { slug: 'e2e-events-workshop', name: 'E2E events workshop' };
const TALK = { slug: 'e2e-events-talk', name: 'E2E events talk' };
// Only for the detail tests, so their events never show up in the lists.
const DETAIL = { slug: 'e2e-events-detail', name: 'E2E events detail' };
const TEST_CATEGORY_SLUGS = [WORKSHOP.slug, TALK.slug, DETAIL.slug];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const HOUR = 60 * 60 * 1000;
const hoursFromNow = (hours: number): Date =>
  new Date(Date.now() + hours * HOUR);

type TestAccount = { id: number; token: string };

describe('Events (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  // Has a role granting event.create.
  let organiser: TestAccount;
  // Signed in, without any role.
  let student: TestAccount;

  // Removes what an interrupted run may have left, then what this run created.
  // Events go first: a category that still has events cannot be deleted.
  const cleanUp = async () => {
    await prisma.event.deleteMany({
      where: { event_category: { slug: { in: TEST_CATEGORY_SLUGS } } },
    });
    await prisma.users.deleteMany({
      where: { email: { endsWith: TEST_DOMAIN } },
    });
    await prisma.event_category.deleteMany({
      where: { slug: { in: TEST_CATEGORY_SLUGS } },
    });
    await prisma.role.deleteMany({ where: { name: TEST_ROLE } });
  };

  // Creates an account that accepted the current terms of use, with an open
  // session written straight into the database.
  const createAccount = async (label: string): Promise<TestAccount> => {
    const token = generateSessionToken();
    const user = await prisma.users.create({
      data: {
        email: `${label}${TEST_DOMAIN}`,
        // These accounts never log in.
        password_hash: 'not-used',
        first_name: label,
        last_name: 'Test',
        user_cgu_acceptance: {
          create: { version: app.get(ConfigService).get('CGU_VERSION') },
        },
        user_session: {
          create: {
            token_hash: hashSessionToken(token),
            expires_at: hoursFromNow(1),
          },
        },
      },
    });
    return { id: user.id, token };
  };

  const countTestEvents = () =>
    prisma.event.count({
      where: { event_category: { slug: { in: TEST_CATEGORY_SLUGS } } },
    });

  beforeAll(async () => {
    app = await createTestApp(100);
    prisma = app.get(PrismaService);
    await cleanUp();

    await prisma.event_category.createMany({
      data: [WORKSHOP, TALK, DETAIL],
    });
    // Same code as the fixtures (data/fixtures/generate.py). Permissions are
    // shared reference data: reused if present, and left in place afterwards.
    const permission = await prisma.permission.upsert({
      where: { code: 'event.create' },
      create: { code: 'event.create', description: 'Créer un événement' },
      update: {},
    });
    const role = await prisma.role.create({
      data: {
        name: TEST_ROLE,
        role_permission: { create: { permission_id: permission.id } },
      },
    });
    organiser = await createAccount('organiser');
    student = await createAccount('student');
    await prisma.user_role.create({
      data: { user_id: organiser.id, role_id: role.id },
    });
  });

  afterAll(async () => {
    await cleanUp();
    await app.close();
  });

  describe('POST /api/events', () => {
    const validEvent = () => ({
      name: 'Atelier Git',
      description: 'Branches, rebase et revues de code.',
      category: WORKSHOP.slug,
      startsAt: hoursFromNow(48).toISOString(),
      endsAt: hoursFromNow(50).toISOString(),
      location: 'Salle 2',
      isOnline: false,
      capacity: 30,
    });

    const create = (token: string | undefined, body: object) => {
      const call = request(app.getHttpServer()).post('/api/events');
      if (token) call.set('Authorization', `Bearer ${token}`);
      return call.send(body);
    };

    it('creates a draft event for an account allowed to create events', async () => {
      const body = validEvent();

      const response = await create(organiser.token, body).expect(201);

      expect(response.body).toEqual({
        id: expect.stringMatching(UUID),
        name: body.name,
        description: body.description,
        category: WORKSHOP,
        startsAt: body.startsAt,
        endsAt: body.endsAt,
        location: body.location,
        isOnline: false,
        capacity: 30,
        status: 'draft',
      });
      const stored = await prisma.event.findUniqueOrThrow({
        where: { public_id: response.body.id },
      });
      expect(stored.created_by).toBe(organiser.id);
      expect(stored.organisation_id).toBeNull();
    });

    it('trims the text fields and leaves the optional fields blank, null or absent empty', async () => {
      const { category, startsAt, endsAt } = validEvent();

      const response = await create(organiser.token, {
        name: '  Hackathon  ',
        description: '   ',
        category,
        startsAt,
        endsAt,
        isOnline: null,
        capacity: null,
      }).expect(201);

      expect(response.body).toMatchObject({
        name: 'Hackathon',
        description: null,
        location: null,
        isOnline: false,
        capacity: null,
      });
    });

    it('refuses a request without a session', async () => {
      await create(undefined, validEvent()).expect(401);
    });

    it('refuses an account without the permission to create events', async () => {
      const before = await countTestEvents();

      const response = await create(student.token, validEvent()).expect(403);

      expect(response.body.message).toBe('Insufficient permissions');
      expect(await countTestEvents()).toBe(before);
    });

    it('reads the permissions at each request, so removing a role takes effect at once', async () => {
      const role = await prisma.role.findUniqueOrThrow({
        where: { name: TEST_ROLE },
      });
      const grant = { user_id: organiser.id, role_id: role.id };
      await prisma.user_role.delete({ where: { user_id_role_id: grant } });

      try {
        await create(organiser.token, validEvent()).expect(403);
      } finally {
        await prisma.user_role.create({ data: grant });
      }
    });

    it.each([
      ['no name', { name: undefined }],
      ['a blank name', { name: '   ' }],
      ['a name longer than 255 characters', { name: 'a'.repeat(256) }],
      [
        'a description longer than 5000 characters',
        { description: 'a'.repeat(5001) },
      ],
      ['no category', { category: undefined }],
      ['a start that is not a date', { startsAt: 'next friday' }],
      ['a start without a time zone', { startsAt: '2030-01-15T18:00:00' }],
      ['a date that does not exist', { startsAt: '2030-02-30T18:00:00Z' }],
      ['a capacity of 0', { capacity: 0 }],
      ['a decimal capacity', { capacity: 1.5 }],
      ['a capacity above 100000', { capacity: 100_001 }],
      ['a status chosen by the client', { status: 'published' }],
      ['an author chosen by the client', { createdBy: 1 }],
    ])('refuses %s', async (_case, change) => {
      const before = await countTestEvents();

      await create(organiser.token, { ...validEvent(), ...change }).expect(400);

      expect(await countTestEvents()).toBe(before);
    });

    it.each([
      [
        'an unknown category',
        { category: 'no-such-category' },
        'Unknown event category',
      ],
      [
        'an end before the start',
        {
          startsAt: hoursFromNow(50).toISOString(),
          endsAt: hoursFromNow(48).toISOString(),
        },
        'endsAt must not be before startsAt',
      ],
      [
        'a start in the past',
        {
          startsAt: hoursFromNow(-1).toISOString(),
          endsAt: hoursFromNow(1).toISOString(),
        },
        'startsAt must be in the future',
      ],
    ])('refuses %s with a clear message', async (_case, change, message) => {
      const before = await countTestEvents();

      const response = await create(organiser.token, {
        ...validEvent(),
        ...change,
      }).expect(400);

      expect(response.body.message).toBe(message);
      expect(await countTestEvents()).toBe(before);
    });
  });

  describe('GET /api/events', () => {
    // Written straight into the database: publishing is not part of the API yet.
    beforeAll(async () => {
      const workshop = await prisma.event_category.findUniqueOrThrow({
        where: { slug: WORKSHOP.slug },
      });
      const talk = await prisma.event_category.findUniqueOrThrow({
        where: { slug: TALK.slug },
      });
      const event = (
        name: string,
        categoryId: number,
        status: event_status,
        startHours: number,
        endHours: number,
      ) => ({
        name,
        event_category_id: categoryId,
        status,
        datetime_start: hoursFromNow(startHours),
        datetime_end: hoursFromNow(endHours),
        created_by: organiser.id,
      });
      await prisma.event.createMany({
        data: [
          event('Later', workshop.id, 'published', 48, 50),
          event('Sooner', workshop.id, 'published', 24, 26),
          event('Ongoing', workshop.id, 'published', -1, 1),
          event('Finished', workshop.id, 'published', -3, -1),
          event('Draft', workshop.id, 'draft', 24, 26),
          event('Cancelled', workshop.id, 'cancelled', 24, 26),
          event('Talk', talk.id, 'published', 24, 26),
        ],
      });
    });

    const list = (
      token: string | undefined,
      query: Record<string, string | number> = {},
    ) => {
      const call = request(app.getHttpServer()).get('/api/events').query(query);
      if (token) call.set('Authorization', `Bearer ${token}`);
      return call;
    };

    const names = (body: { items: { name: string }[] }) =>
      body.items.map((item) => item.name);

    it('lists the published events that have not ended, soonest first, to any signed-in account', async () => {
      const response = await list(student.token, {
        category: WORKSHOP.slug,
      }).expect(200);

      expect(names(response.body)).toEqual(['Ongoing', 'Sooner', 'Later']);
      expect(response.body.total).toBe(3);
    });

    it('describes each event with its public id only', async () => {
      const stored = await prisma.event.findFirstOrThrow({
        where: { name: 'Talk', event_category: { slug: TALK.slug } },
      });

      const response = await list(student.token, {
        category: TALK.slug,
      }).expect(200);

      expect(response.body).toEqual({
        items: [
          {
            id: stored.public_id,
            name: 'Talk',
            description: null,
            category: TALK,
            startsAt: stored.datetime_start.toISOString(),
            endsAt: stored.datetime_end.toISOString(),
            location: null,
            isOnline: false,
            capacity: null,
            status: 'published',
          },
        ],
        total: 1,
      });
    });

    it('returns an empty list for a category without events', async () => {
      const response = await list(student.token, {
        category: 'no-such-category',
      }).expect(200);

      expect(response.body).toEqual({ items: [], total: 0 });
    });

    it('pages through the events', async () => {
      const first = await list(student.token, {
        category: WORKSHOP.slug,
        limit: 2,
      }).expect(200);
      const second = await list(student.token, {
        category: WORKSHOP.slug,
        limit: 2,
        offset: 2,
      }).expect(200);

      expect(names(first.body)).toEqual(['Ongoing', 'Sooner']);
      expect(names(second.body)).toEqual(['Later']);
      expect(second.body.total).toBe(3);
    });

    it.each([
      ['a limit of 0', { limit: 0 }],
      ['a limit above 100', { limit: 101 }],
      ['a decimal limit', { limit: '2.5' }],
      ['a negative offset', { offset: -1 }],
      ['an offset above 10000', { offset: 10_001 }],
      ['an offset that is not a number', { offset: 'abc' }],
      ['an unknown filter', { status: 'draft' }],
    ])('refuses %s', async (_case, query) => {
      await list(student.token, query).expect(400);
    });

    it('refuses a request without a session', async () => {
      await list(undefined).expect(401);
    });
  });

  describe('GET /api/events/:id', () => {
    // Public id of each event, by name.
    const ids: Record<string, string> = {};

    beforeAll(async () => {
      const detail = await prisma.event_category.findUniqueOrThrow({
        where: { slug: DETAIL.slug },
      });
      const events: [string, event_status, number, number][] = [
        ['Published', 'published', 24, 26],
        ['Cancelled', 'cancelled', 24, 26],
        ['Finished', 'published', -3, -1],
        ['Draft', 'draft', 24, 26],
      ];
      for (const [name, status, startHours, endHours] of events) {
        const event = await prisma.event.create({
          data: {
            name,
            status,
            event_category_id: detail.id,
            datetime_start: hoursFromNow(startHours),
            datetime_end: hoursFromNow(endHours),
            created_by: organiser.id,
          },
          select: { public_id: true },
        });
        ids[name] = event.public_id;
      }
    });

    const show = (token: string | undefined, id: string) => {
      const call = request(app.getHttpServer()).get(`/api/events/${id}`);
      if (token) call.set('Authorization', `Bearer ${token}`);
      return call;
    };

    // A cancelled or finished event stays readable, so that people who
    // registered can see what happened to it.
    it.each(['Published', 'Cancelled', 'Finished'])(
      'shows the %s event to any signed-in account',
      async (name) => {
        const response = await show(student.token, ids[name]).expect(200);

        expect(response.body).toMatchObject({
          id: ids[name],
          name,
          category: DETAIL,
        });
      },
    );

    it('shows a draft to its author', async () => {
      const response = await show(organiser.token, ids.Draft).expect(200);

      expect(response.body).toMatchObject({ id: ids.Draft, status: 'draft' });
    });

    it("answers for another account's draft as for an unknown event", async () => {
      const draft = await show(student.token, ids.Draft).expect(404);
      const unknown = await show(student.token, randomUUID()).expect(404);

      expect(draft.body.message).toBe('Event not found');
      expect(unknown.body.message).toBe(draft.body.message);
    });

    it('refuses an id that is not a UUID', async () => {
      await show(student.token, 'not-a-uuid').expect(400);
    });

    it('refuses a request without a session', async () => {
      await show(undefined, ids.Published).expect(401);
    });
  });
});
