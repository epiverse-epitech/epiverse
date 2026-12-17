import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';

const REQUIRED_ROLE_KEY = 'requiredRole';

// Marks a route that needs a role. Use with @UseGuards(SessionGuard, RolesGuard):
// SessionGuard reads the roles of the account first.
export const RequireRole = (role: string) =>
  SetMetadata(REQUIRED_ROLE_KEY, role);

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const role = this.reflector.getAllAndOverride<string | undefined>(
      REQUIRED_ROLE_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!role) return true;
    const { roles } = context.switchToHttp().getRequest<{ roles?: string[] }>();
    if (!roles?.includes(role)) {
      throw new ForbiddenException(`This action needs the ${role} role`);
    }
    return true;
  }
}
