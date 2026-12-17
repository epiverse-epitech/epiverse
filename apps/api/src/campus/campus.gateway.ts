import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SkipThrottle } from '@nestjs/throttler';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
} from '@nestjs/websockets';
import type { Namespace, Socket } from 'socket.io';
import { findOpenSession, OpenSession } from '../auth/session-lookup';
import { EnvironmentVariables } from '../config/env.validation';
import { PrismaService } from '../prisma/prisma.service';
import { CAMPUS_MAPS, Position, readPosition } from './campus-maps';
import { MoveLimiter } from './move-limiter';

// What other players receive: the public id and a short name, never the e-mail.
export type Player = { id: string; displayName: string } & Position;

type ErrorAck = { error: string };

type Presence = {
  socket: Socket;
  token: string;
  userId: number;
  player: Player;
  mapId: string | null;
  limiter: MoveLimiter;
  joinLimiter: MoveLimiter;
  checkedAt: number;
  expiry: NodeJS.Timeout;
};

const MOVES_PER_SECOND = 20;
// Each join reads the session in the database: kept low.
const JOINS_PER_SECOND = 5;
// Moves check the session again at most this often; joining always does.
const RECHECK_MS = 30_000;
const AUTH_REQUIRED = 'Authentication required';
const CGU_REQUIRED = 'The current terms of use must be accepted';

const room = (mapId: string) => `map:${mapId}`;

// Realtime rooms of the campus (#148): one room per map. Clients connect to
// the /campus namespace on path /api/socket.io (behind the same proxy rule as
// the API) with { auth: { token } }, the session token of the HTTP API.
// Presence is kept in memory: one API instance. See README, Campus realtime.
@SkipThrottle()
@WebSocketGateway({
  namespace: '/campus',
  path: '/api/socket.io',
  // Positions are tiny: refuse any message over 16 KB (default 1 MB).
  maxHttpBufferSize: 16_000,
})
export class CampusGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  private readonly logger = new Logger(CampusGateway.name);
  // One connection per account: the newest replaces the others.
  private readonly presence = new Map<number, Presence>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<EnvironmentVariables, true>,
  ) {}

  // Checks the session before the connection is accepted.
  afterInit(namespace: Namespace): void {
    namespace.use((socket, next) => {
      const token: unknown = socket.handshake.auth?.token;
      if (typeof token !== 'string' || token === '') {
        next(new Error(AUTH_REQUIRED));
        return;
      }
      this.lookup(token)
        .then((session) => {
          if (!session) return next(new Error(AUTH_REQUIRED));
          if (!session.cguAccepted) return next(new Error(CGU_REQUIRED));
          socket.data = { token, session };
          next();
        })
        .catch(() => next(new Error(AUTH_REQUIRED)));
    });
  }

  handleConnection(socket: Socket): void {
    const { token, session } = socket.data as {
      token: string;
      session: OpenSession;
    };
    this.presence.get(session.userId)?.socket.disconnect(true);
    // Closes the connection when the session expires.
    const expiry = setTimeout(
      () => socket.disconnect(true),
      Math.min(session.expiresAt.getTime() - Date.now(), 2_147_483_647),
    );
    this.presence.set(session.userId, {
      socket,
      token,
      userId: session.userId,
      player: {
        id: session.publicId,
        displayName: `${session.firstName} ${session.lastName.charAt(0)}.`,
        x: 0,
        y: 0,
        direction: 'down',
      },
      mapId: null,
      limiter: new MoveLimiter(MOVES_PER_SECOND),
      joinLimiter: new MoveLimiter(JOINS_PER_SECOND),
      checkedAt: Date.now(),
      expiry,
    });
  }

  handleDisconnect(socket: Socket): void {
    const presence = this.ownPresence(socket);
    if (!presence) return;
    clearTimeout(presence.expiry);
    this.leaveMap(presence);
    this.presence.delete(presence.userId);
  }

  @SubscribeMessage('join')
  async join(
    @ConnectedSocket() socket: Socket,
    @MessageBody() body: unknown,
  ): Promise<{ players: Player[] } | ErrorAck> {
    const presence = this.ownPresence(socket);
    if (!presence) return { error: AUTH_REQUIRED };
    if (!presence.joinLimiter.take()) return { error: 'Too many requests' };
    if (!(await this.stillOpen(presence))) return { error: AUTH_REQUIRED };
    const mapId = (body as { mapId?: unknown } | null)?.mapId;
    if (typeof mapId !== 'string' || !CAMPUS_MAPS.has(mapId)) {
      return { error: 'Unknown map' };
    }
    const position = readPosition(body);
    if (!position) {
      return { error: 'Invalid position' };
    }
    this.leaveMap(presence);
    presence.player = { ...presence.player, ...position };
    presence.mapId = mapId;
    const players = [...this.presence.values()]
      .filter((p) => p.mapId === mapId && p.userId !== presence.userId)
      .map((p) => p.player);
    await socket.join(room(mapId));
    socket.to(room(mapId)).emit('joined', presence.player);
    return { players };
  }

  @SubscribeMessage('move')
  async move(
    @ConnectedSocket() socket: Socket,
    @MessageBody() body: unknown,
  ): Promise<ErrorAck | undefined> {
    const presence = this.ownPresence(socket);
    if (!presence) return { error: AUTH_REQUIRED };
    if (!presence.mapId) return { error: 'Join a map first' };
    // Above the limit, the move is dropped without an answer.
    if (!presence.limiter.take()) return undefined;
    const position = readPosition(body);
    if (!position) return { error: 'Invalid position' };
    if (
      Date.now() - presence.checkedAt > RECHECK_MS &&
      !(await this.stillOpen(presence))
    ) {
      return { error: AUTH_REQUIRED };
    }
    presence.player = { ...presence.player, ...position };
    socket.to(room(presence.mapId)).emit('moved', presence.player);
    return undefined;
  }

  @SubscribeMessage('leave')
  leave(@ConnectedSocket() socket: Socket): { ok: true } {
    const presence = this.ownPresence(socket);
    if (presence) this.leaveMap(presence);
    return { ok: true };
  }

  // Lets a client measure the delay, and tests wait for queued messages.
  @SubscribeMessage('ping')
  ping(): string {
    return 'pong';
  }

  private ownPresence(socket: Socket): Presence | undefined {
    const session = (socket.data as { session?: OpenSession }).session;
    const presence = session && this.presence.get(session.userId);
    return presence?.socket === socket ? presence : undefined;
  }

  private leaveMap(presence: Presence): void {
    if (!presence.mapId) return;
    const left = room(presence.mapId);
    presence.socket.to(left).emit('left', { id: presence.player.id });
    void presence.socket.leave(left);
    presence.mapId = null;
  }

  // A revoked or expired session, a closed account or terms no longer accepted
  // close the connection.
  private async stillOpen(presence: Presence): Promise<boolean> {
    const session = await this.lookup(presence.token).catch(() => null);
    if (!session?.cguAccepted) {
      presence.socket.disconnect(true);
      return false;
    }
    presence.checkedAt = Date.now();
    return true;
  }

  private lookup(token: string): Promise<OpenSession | null> {
    return findOpenSession(
      this.prisma,
      token,
      this.config.get('CGU_VERSION', { infer: true }),
    ).catch((error: unknown) => {
      this.logger.warn('Campus session check failed');
      throw error;
    });
  }
}
