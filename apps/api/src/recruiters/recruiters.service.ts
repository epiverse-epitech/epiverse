import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CompanyDto, RecruiterStatusDto } from './dto/recruiter.dto';
import { RECRUITER_STATE, recruiterStatus } from './recruiter-state';

@Injectable()
export class RecruitersService {
  constructor(private readonly prisma: PrismaService) {}

  async companies(): Promise<CompanyDto[]> {
    const rows = await this.prisma.organisation.findMany({
      where: { type: 'company', company: { isNot: null } },
      select: { public_id: true, name: true },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
    return rows.map((r) => ({ id: r.public_id, name: r.name }));
  }

  async status(userId: number): Promise<RecruiterStatusDto> {
    const row = await this.prisma.users.findUniqueOrThrow({
      where: { id: userId },
      select: RECRUITER_STATE,
    });
    return recruiterStatus(row);
  }

  // Attaches the account to the company and waits for an admin. When the company
  // has an e-mail domain (company.domain), the verified address must be of it.
  async ask(
    userId: number,
    companyPublicId: string,
  ): Promise<RecruiterStatusDto> {
    await this.prisma.$transaction(async (tx) => {
      const user = await tx.users.findUniqueOrThrow({
        where: { id: userId },
        select: { email: true, email_verified_at: true, company_id: true },
      });
      // Without a verified address, anyone could type one of the company's
      // domain and look legitimate to the admin.
      if (user.email_verified_at === null) {
        throw new ForbiddenException('Verify your e-mail address first');
      }
      if (user.company_id !== null) {
        throw new ConflictException(
          'A recruiter request already exists for this account',
        );
      }
      const company = await tx.organisation.findFirst({
        where: { public_id: companyPublicId, type: 'company' },
        select: { id: true, company: { select: { domain: true } } },
      });
      if (!company?.company) {
        throw new BadRequestException('Unknown company');
      }
      const domain = company.company.domain?.toLowerCase();
      const emailDomain = user.email
        .slice(user.email.lastIndexOf('@') + 1)
        .toLowerCase();
      if (domain && domain !== emailDomain) {
        throw new BadRequestException(
          'Your e-mail address does not belong to this company',
        );
      }
      // Conditional update: two requests at once cannot both attach a company.
      const { count } = await tx.users.updateMany({
        where: { id: userId, company_id: null },
        data: { company_id: company.id, updated_at: new Date() },
      });
      if (count === 0) {
        throw new ConflictException(
          'A recruiter request already exists for this account',
        );
      }
      await tx.audit_log.create({
        data: {
          user_id: userId,
          action: 'recruiter.requested',
          entity_type: 'users',
          entity_id: userId,
          payload: { companyId: companyPublicId },
        },
      });
    });
    return this.status(userId);
  }
}
