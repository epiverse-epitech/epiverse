import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Server } from 'node:http';
import { AddressInfo } from 'node:net';
import { io, Socket } from 'socket.io-client';
import { App } from 'supertest/types';
import {
  generateSessionToken,
  hashSessionToken,
} from '../src/auth/session-token';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './support/create-test-app';

// Every account created here uses this domain, so cleanup never touches other data.
const TEST_DOMAIN = '@campus-realtime.e2e.test';

type Player = {
  id: string;
  displayName: string;
  x: number;
  y: number;
  direction: string;
};

describe('Campus realtime rooms (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let currentCgu: string;
  let url: string;
  const sockets: Socket[] = [];

  beforeAll(async () => {
    app = await createTestApp(200);
    await app.listen(0);
    const server = app.getHttpServer() as unknown as Server;
    const { port } = server.address() as AddressInfo;
    url = `http://127.0.0.1:${port}/campus`;
    prisma = app.get(PrismaService);
    currentCgu = app.get(ConfigService).get<string>('CGU_VERSION')!;
  });

  afterEach(async () => {
    sockets.splice(0).forEach((s) => s.disconnect());
    await prisma.users.deleteMany({
      where: { email: { endsWith: TEST_DOMAIN } },
    });
  });

  afterAll(async () => {
    await app.close();
  });

  // Creates an account with an open session; returns its session token.
  const account = async (
    firstName: string,
    { cgu = true } = {},
  ): Promise<{ token: string; publicId: string }> => {
    const token = generateSessionToken();
    const user = await prisma.users.create({
      data: {
        email: `${firstName.toLowerCase()}${TEST_DOMAIN}`,
        password_hash: 'not-used-by-these-tests',
        first_name: firstName,
        last_name: 'Lovelace',
        user_cgu_acceptance: cgu
          ? { create: { version: currentCgu } }
          : undefined,
        user_session: {
          create: {
            token_hash: hashSessionToken(token),
            expires_at: new Date(Date.now() + 60_000),
          },
        },
      },
    });
    return { token, publicId: user.public_id };
  };

  const open = (token?: string): Socket => {
    const socket = io(url, {
      path: '/api/socket.io',
      transports: ['websocket'],
      auth: token ? { token } : {},
      reconnection: false,
      forceNew: true,
    });
    sockets.push(socket);
    return socket;
  };

  const connected = (socket: Socket) =>
    new Promise<void>((resolve, reject) => {
      socket.once('connect', () => resolve());
      socket.once('connect_error', reject);
    });

  const refused = (socket: Socket) =>
    new Promise<string>((resolve, reject) => {
      socket.once('connect', () => reject(new Error('connected')));
      socket.once('connect_error', (error) => resolve(error.message));
    });

  const connect = async (token: string): Promise<Socket> => {
    const socket = open(token);
    await connected(socket);
    return socket;
  };

  const next = <T>(socket: Socket, event: string) =>
    new Promise<T>((resolve) => socket.once(event, resolve));

  const join = (socket: Socket, mapId = 'hall', x = 4, y = 5) =>
    socket.emitWithAck('join', { mapId, x, y, direction: 'down' });

  describe('access', () => {
    it('refuses a connection without a session token', async () => {
      expect(await refused(open())).toBe('Authentication required');
    });

    it('refuses an unknown or revoked session token', async () => {
      const ada = await account('Ada');
      await prisma.user_session.updateMany({
        where: { token_hash: hashSessionToken(ada.token) },
        data: { revoked_at: new Date() },
      });

      expect(await refused(open(ada.token))).toBe('Authentication required');
      expect(await refused(open(generateSessionToken()))).toBe(
        'Authentication required',
      );
    });

    it('refuses an account that has not accepted the current terms', async () => {
      const ada = await account('Ada', { cgu: false });

      expect(await refused(open(ada.token))).toBe(
        'The current terms of use must be accepted',
      );
    });
  });

  describe('rooms', () => {
    it('lets two sessions join the same map and see each other', async () => {
      const ada = await account('Ada');
      const bob = await account('Bob');
      const a = await connect(ada.token);
      const b = await connect(bob.token);

      expect(await join(a, 'hall', 4, 5)).toEqual({ players: [] });
      const seen = next<Player>(a, 'joined');
      const answer = await join(b, 'hall', 10, 3);

      expect(answer).toEqual({
        players: [
          {
            id: ada.publicId,
            displayName: 'Ada L.',
            x: 4,
            y: 5,
            direction: 'down',
          },
        ],
      });
      expect(await seen).toEqual({
        id: bob.publicId,
        displayName: 'Bob L.',
        x: 10,
        y: 3,
        direction: 'down',
      });
    });

    it('synchronizes positions with the other players of the map', async () => {
      const a = await connect((await account('Ada')).token);
      const b = await connect((await account('Bob')).token);
      await join(a);
      await join(b);

      const moved = next<Player>(a, 'moved');
      b.emit('move', { x: 6.5, y: 7.25, direction: 'left' });

      expect(await moved).toMatchObject({ x: 6.5, y: 7.25, direction: 'left' });
    });

    it('keeps maps apart', async () => {
      const a = await connect((await account('Ada')).token);
      const b = await connect((await account('Bob')).token);
      const c = await connect((await account('Cy')).token);
      await join(a, 'hall');
      await join(b, 'amphi');
      await join(c, 'hall');
      const received: Player[] = [];
      a.on('moved', (p: Player) => received.push(p));

      b.emit('move', { x: 1, y: 1, direction: 'up' });
      const fromSameMap = next<Player>(a, 'moved');
      c.emit('move', { x: 2, y: 2, direction: 'up' });
      await fromSameMap;

      expect(received.map((p) => p.x)).toEqual([2]);
    });

    it('tells the others when a player leaves or changes map', async () => {
      const ada = await account('Ada');
      const a = await connect(ada.token);
      const b = await connect((await account('Bob')).token);
      await join(a, 'hall');
      await join(b, 'hall');

      const left = next<{ id: string }>(b, 'left');
      await join(a, 'amphi');

      expect(await left).toEqual({ id: ada.publicId });
    });

    it('tells the others when a player disconnects', async () => {
      const ada = await account('Ada');
      const a = await connect(ada.token);
      const b = await connect((await account('Bob')).token);
      await join(a);
      await join(b);

      const left = next<{ id: string }>(b, 'left');
      a.disconnect();

      expect(await left).toEqual({ id: ada.publicId });
    });

    it('lets a player reconnect and join again', async () => {
      const ada = await account('Ada');
      const b = await connect((await account('Bob')).token);
      await join(b);
      const first = await connect(ada.token);
      await join(first);
      first.disconnect();
      await next(b, 'left');

      const again = await connect(ada.token);
      const seen = next<Player>(b, 'joined');
      const answer = await join(again);

      expect((await seen).id).toBe(ada.publicId);
      expect(answer.players).toHaveLength(1);
    });

    it('tells the others when a new connection replaces one on a map', async () => {
      const ada = await account('Ada');
      const b = await connect((await account('Bob')).token);
      await join(b);
      await join(await connect(ada.token));

      const left = next<{ id: string }>(b, 'left');
      await connect(ada.token);

      expect(await left).toEqual({ id: ada.publicId });
    });

    it('keeps one connection per account: a new one replaces the old', async () => {
      const ada = await account('Ada');
      const first = await connect(ada.token);
      const closed = next<string>(first, 'disconnect');

      await connect(ada.token);

      expect(await closed).toBe('io server disconnect');
    });
  });

  describe('refusals', () => {
    it.each([
      [
        'an unknown map',
        { mapId: 'roof', x: 1, y: 1, direction: 'up' },
        'Unknown map',
      ],
      [
        'a negative position',
        { mapId: 'hall', x: -1, y: 1, direction: 'up' },
        'Invalid position',
      ],
      [
        'a position that is not a number',
        { mapId: 'hall', x: '1', y: 1, direction: 'up' },
        'Invalid position',
      ],
      [
        'an unknown direction',
        { mapId: 'hall', x: 1, y: 1, direction: 'north' },
        'Invalid position',
      ],
    ])('refuses to join with %s', async (_case, body, error) => {
      const a = await connect((await account('Ada')).token);

      expect(await a.emitWithAck('join', body)).toEqual({ error });
    });

    it('refuses a move before joining a map', async () => {
      const a = await connect((await account('Ada')).token);

      expect(
        await a.emitWithAck('move', { x: 1, y: 1, direction: 'up' }),
      ).toEqual({ error: 'Join a map first' });
    });

    it('closes the connection when the session is revoked', async () => {
      const ada = await account('Ada');
      const a = await connect(ada.token);
      const closed = next<string>(a, 'disconnect');
      await prisma.user_session.updateMany({
        where: { token_hash: hashSessionToken(ada.token) },
        data: { revoked_at: new Date() },
      });

      // Joining checks the session again.
      await join(a).catch(() => undefined);

      expect(await closed).toBe('io server disconnect');
    });

    it('refuses joins sent faster than the limit', async () => {
      const a = await connect((await account('Ada')).token);

      const answers = await Promise.all(
        Array.from({ length: 10 }, () => join(a)),
      );

      expect(answers).toContainEqual({ error: 'Too many requests' });
      expect(answers.filter((r) => 'players' in r).length).toBeLessThanOrEqual(
        5,
      );
    });

    it('drops moves sent faster than the limit', async () => {
      const a = await connect((await account('Ada')).token);
      const b = await connect((await account('Bob')).token);
      await join(a);
      await join(b);
      let received = 0;
      a.on('moved', () => (received += 1));

      for (let i = 0; i < 100; i += 1) {
        b.emit('move', { x: 1, y: 1, direction: 'up' });
      }
      await b.emitWithAck('ping');

      expect(received).toBeGreaterThan(0);
      expect(received).toBeLessThanOrEqual(20);
    });

    it('never sends the e-mail address of a player', async () => {
      const a = await connect((await account('Ada')).token);
      const b = await connect((await account('Bob')).token);
      await join(a);

      const answer = await join(b);

      expect(JSON.stringify(answer)).not.toContain('@');
    });
  });
});
