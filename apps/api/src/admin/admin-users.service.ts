import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RECRUITER_ROLE } from '../recruiters/recruiter-state';
import { AdminUserDto, AdminUserPageDto } from './dto/admin-user.dto';

export const PAGE_SIZE = 50;

// These roles follow the user's own choices (student path, mentor sheet):
// an admin does not give or take them.
const SELF_SERVICE_ROLES = new Set(['student', 'mentor']);

const USER = {
  public_id: true,
  email: true,
  first_name: true,
  last_name: true,
  is_active: true,
  created_at: true,
  user_role: { select: { role: { select: { name: true } } } },
} satisfies Prisma.usersSelect;

type UserRow = Prisma.usersGetPayload<{ select: typeof USER }>;

const rolesOf = (row: { user_role: { role: { name: string } }[] }) =>
  row.user_role.map((r) => r.role.name).sort();

const toDto = (row: UserRow): AdminUserDto => ({
  id: row.public_id,
  email: row.email,
  firstName: row.first_name,
  lastName: row.last_name,
  roles: rolesOf(row),
  isActive: row.is_active,
  createdAt: row.created_at,
});

@Injectable()
export class AdminUsersService {
  constructor(private readonly prisma: PrismaService) {}

  async search(
    query: string | undefined,
    page: number,
  ): Promise<AdminUserPageDto> {
    // Long search text is cut, to keep the query cheap.
    const words = query?.trim().slice(0, 100);
    const where: Prisma.usersWhereInput = {
      deleted_at: null,
      ...(words
        ? {
            OR: [
              { email: { contains: words, mode: 'insensitive' } },
              { first_name: { contains: words, mode: 'insensitive' } },
              { last_name: { contains: words, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.users.findMany({
        where,
        select: USER,
        orderBy: { id: 'asc' },
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
      }),
      this.prisma.users.count({ where }),
    ]);
    return { items: rows.map(toDto), page, pageSize: PAGE_SIZE, total };
  }

  // Gives or takes a role (FR-ADM-001). An admin never changes their own roles,
  // and each real change is written to the audit log with before and after.
  async change(
    adminId: number,
    targetPublicId: string,
    roleName: string,
    grant: boolean,
  ): Promise<AdminUserDto> {
    return this.prisma.$transaction(async (tx) => {
      const target = await tx.users.findFirst({
        where: { public_id: targetPublicId, deleted_at: null },
        select: { id: true, ...USER },
      });
      if (!target) {
        throw new NotFoundException('Unknown account');
      }
      if (target.id === adminId) {
        throw new ForbiddenException('You cannot change your own roles');
      }
      if (grant && roleName === RECRUITER_ROLE) {
        throw new BadRequestException(
          `${RECRUITER_ROLE} is given by approving a recruiter request`,
        );
      }
      if (SELF_SERVICE_ROLES.has(roleName)) {
        throw new BadRequestException(
          'This role comes from the user’s own choice',
        );
      }
      const role = await tx.role.findUnique({
        where: { name: roleName },
        select: { id: true },
      });
      if (!role) {
        throw new BadRequestException('Unknown role');
      }
      const before = rolesOf(target);
      const key = { user_id_role_id: { user_id: target.id, role_id: role.id } };
      if (grant && !before.includes(roleName)) {
        await tx.user_role.create({
          data: { user_id: target.id, role_id: role.id },
        });
      } else if (!grant && before.includes(roleName)) {
        await tx.user_role.delete({ where: key });
      } else {
        return toDto(target);
      }
      const updated = await tx.users.findUniqueOrThrow({
        where: { id: target.id },
        select: USER,
      });
      await tx.audit_log.create({
        data: {
          user_id: adminId,
          action: grant ? 'role.granted' : 'role.revoked',
          entity_type: 'users',
          entity_id: target.id,
          payload: { role: roleName, before, after: rolesOf(updated) },
        },
      });
      return toDto(updated);
    });
  }
}
