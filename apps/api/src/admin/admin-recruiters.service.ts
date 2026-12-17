import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RecruiterStatusDto } from '../recruiters/dto/recruiter.dto';
import {
  RECRUITER_ROLE,
  RECRUITER_STATE,
  recruiterStatus,
} from '../recruiters/recruiter-state';
import { RecruiterRequestDto } from './dto/recruiter-request.dto';

// Pending: attached to a company, without the recruiter role.
const PENDING: Prisma.usersWhereInput = {
  company_id: { not: null },
  deleted_at: null,
  user_role: { none: { role: { name: RECRUITER_ROLE } } },
};

const roleNames = (row: { user_role: { role: { name: string } }[] }) =>
  row.user_role.map((r) => r.role.name).sort();

@Injectable()
export class AdminRecruitersService {
  constructor(private readonly prisma: PrismaService) {}

  async pending(): Promise<RecruiterRequestDto[]> {
    const rows = await this.prisma.users.findMany({
      where: PENDING,
      select: {
        public_id: true,
        email: true,
        first_name: true,
        last_name: true,
        ...RECRUITER_STATE,
      },
      orderBy: { updated_at: 'asc' },
    });
    return rows.map((r) => ({
      user: {
        id: r.public_id,
        email: r.email,
        firstName: r.first_name,
        lastName: r.last_name,
      },
      company: recruiterStatus(r).company!,
    }));
  }

  // Approve gives the recruiter role; reject detaches the company. Both are
  // written to the audit log, and an admin never decides on their own request.
  async decide(
    adminId: number,
    userPublicId: string,
    approve: boolean,
  ): Promise<RecruiterStatusDto> {
    return this.prisma.$transaction(async (tx) => {
      const user = await tx.users.findFirst({
        where: { public_id: userPublicId, deleted_at: null },
        select: { id: true, ...RECRUITER_STATE },
      });
      if (user?.id === adminId) {
        throw new ForbiddenException('You cannot change your own roles');
      }
      const state = user && recruiterStatus(user);
      if (!user || state?.status !== 'pending') {
        throw new NotFoundException(
          'No pending recruiter request for this account',
        );
      }
      const before = roleNames(user);
      if (approve) {
        const role = await tx.role.upsert({
          where: { name: RECRUITER_ROLE },
          create: {
            name: RECRUITER_ROLE,
            description: "Représentant d'entreprise",
          },
          update: {},
          select: { id: true },
        });
        await tx.user_role.create({
          data: { user_id: user.id, role_id: role.id },
        });
      } else {
        await tx.users.update({
          where: { id: user.id },
          data: { company_id: null, updated_at: new Date() },
        });
      }
      const updated = await tx.users.findUniqueOrThrow({
        where: { id: user.id },
        select: RECRUITER_STATE,
      });
      await tx.audit_log.create({
        data: {
          user_id: adminId,
          action: approve ? 'recruiter.approved' : 'recruiter.rejected',
          entity_type: 'users',
          entity_id: user.id,
          payload: {
            companyId: state.company!.id,
            before,
            after: roleNames(updated),
          },
        },
      });
      return recruiterStatus(updated);
    });
  }
}
