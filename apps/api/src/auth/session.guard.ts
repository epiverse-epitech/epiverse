import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { EnvironmentVariables } from '../config/env.validation';
import { PrismaService } from '../prisma/prisma.service';
import { AccountDto } from './dto/account.dto';
import { findOpenSession } from './session-lookup';

type AuthenticatedRequest = Request & {
  account?: AccountDto;
  sessionId?: number;
  userId?: number;
  cguAccepted?: boolean;
};

const ALLOW_PENDING_CGU_KEY = 'allowPendingCgu';

// Marks a route that stays available while the account has not accepted the
// current terms of use: reading the account, logging out, accepting the terms.
export const AllowPendingCgu = () => SetMetadata(ALLOW_PENDING_CGU_KEY, true);

// Protects a route with the session token sent as "Authorization: Bearer <token>".
// Every failure gets the same message, so a client cannot tell a missing token
// from an unknown, revoked or expired one, or one of a closed account.
// An account that has not accepted the current terms of use (CGU_VERSION)
// then gets 403 on every route not marked @AllowPendingCgu().
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<EnvironmentVariables, true>,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = readBearerToken(request);
    if (!token) {
      throw new UnauthorizedException('Authentication required');
    }

    const session = await findOpenSession(
      this.prisma,
      token,
      this.config.get('CGU_VERSION', { infer: true }),
    );
    if (!session) {
      throw new UnauthorizedException('Authentication required');
    }

    request.sessionId = session.sessionId;
    request.userId = session.userId;
    request.cguAccepted = session.cguAccepted;
    request.account = {
      id: session.publicId,
      email: session.email,
      firstName: session.firstName,
      lastName: session.lastName,
    };

    const allowPendingCgu = this.reflector.getAllAndOverride<boolean>(
      ALLOW_PENDING_CGU_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!request.cguAccepted && !allowPendingCgu) {
      throw new ForbiddenException('The current terms of use must be accepted');
    }
    return true;
  }
}

function readBearerToken(request: Request): string | undefined {
  const [scheme, token] = request.headers.authorization?.split(' ') ?? [];
  return scheme?.toLowerCase() === 'bearer' && token ? token : undefined;
}

const requestOf = (context: ExecutionContext): AuthenticatedRequest =>
  context.switchToHttp().getRequest<AuthenticatedRequest>();

// Reads the account that SessionGuard attached to the request.
export const CurrentAccount = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AccountDto =>
    requestOf(context).account!,
);

// Reads the id of the session that SessionGuard checked.
export const CurrentSessionId = createParamDecorator(
  (_data: unknown, context: ExecutionContext): number =>
    requestOf(context).sessionId!,
);

// Reads the internal id of the account. Never return it to the client.
export const CurrentUserId = createParamDecorator(
  (_data: unknown, context: ExecutionContext): number =>
    requestOf(context).userId!,
);

// Reads whether the account accepted the current terms of use.
export const CurrentCguAccepted = createParamDecorator(
  (_data: unknown, context: ExecutionContext): boolean =>
    requestOf(context).cguAccepted!,
);
