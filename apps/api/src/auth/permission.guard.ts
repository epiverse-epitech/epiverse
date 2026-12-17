import {
  applyDecorators,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UseGuards,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';
import { AuthenticatedRequest, SessionGuard } from './session.guard';

// Codes of the permission table, as seeded by data/fixtures/generate.py.
export type PermissionCode = 'event.create';

const PERMISSION_KEY = 'requiredPermission';

// Read from the database at each request: removing a role takes effect at
// once, without waiting for the session to end.
@Injectable()
class PermissionGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const code = this.reflector.getAllAndOverride<PermissionCode | undefined>(
      PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );
    const { userId } = context
      .switchToHttp()
      .getRequest<AuthenticatedRequest>();
    // Both are set by @RequirePermission(). Without userId, Prisma would drop
    // the filter and count the roles of every account.
    if (!code || userId === undefined) {
      throw new Error(
        'PermissionGuard must run after SessionGuard, through @RequirePermission()',
      );
    }

    const grantingRoles = await this.prisma.user_role.count({
      where: {
        user_id: userId,
        role: { role_permission: { some: { permission: { code } } } },
      },
    });
    if (grantingRoles === 0) {
      throw new ForbiddenException('Insufficient permissions');
    }
    return true;
  }
}

// Protects a route with a session (SessionGuard) and a permission granted by
// one of the account's roles. Both guards are applied here, in this order, so
// that the permission is never checked without a session.
export const RequirePermission = (code: PermissionCode) =>
  applyDecorators(
    SetMetadata(PERMISSION_KEY, code),
    UseGuards(SessionGuard, PermissionGuard),
    ApiBearerAuth(),
    ApiUnauthorizedResponse({ description: 'Missing or invalid session.' }),
    ApiForbiddenResponse({
      description: `Terms of use not accepted, or missing permission ${code}.`,
    }),
  );
