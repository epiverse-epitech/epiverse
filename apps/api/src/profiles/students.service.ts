import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PublicStudentProfileDto } from './dto/public-student-profile.dto';

const PUBLIC_PROFILE = {
  id: true,
  public_id: true,
  first_name: true,
  last_name: true,
  visibility: true,
  school_id: true,
  school: {
    select: { organisation: { select: { public_id: true, name: true } } },
  },
  student_profile: {
    select: {
      year_level: true,
      graduation_year: true,
      city: true,
      bio: true,
      program: { select: { public_id: true, name: true } },
    },
  },
  user_interest: {
    select: { interest: { select: { id: true, label: true } } },
    orderBy: { interest: { label: 'asc' } },
  },
} satisfies Prisma.usersSelect;

@Injectable()
export class StudentsService {
  constructor(private readonly prisma: PrismaService) {}

  // Another student's profile (FR-PRO-002). Hidden profiles answer exactly like
  // unknown ones, so nothing can be inferred from an id.
  async view(
    viewerId: number,
    publicId: string,
  ): Promise<PublicStudentProfileDto> {
    const [target, viewer] = await Promise.all([
      this.prisma.users.findFirst({
        where: { public_id: publicId, is_active: true, deleted_at: null },
        select: PUBLIC_PROFILE,
      }),
      this.prisma.users.findUniqueOrThrow({
        where: { id: viewerId },
        select: { school_id: true, email_verified_at: true },
      }),
    ]);
    const profile = target?.student_profile;
    if (!target || !profile || !canSee(target, viewerId, viewer)) {
      throw new NotFoundException('Unknown student');
    }
    const school = target.school?.organisation;
    return {
      id: target.public_id,
      firstName: target.first_name,
      lastName: target.last_name,
      yearLevel: profile.year_level,
      graduationYear: profile.graduation_year,
      city: profile.city,
      bio: profile.bio,
      school: school ? { id: school.public_id, name: school.name } : null,
      program: profile.program
        ? { id: profile.program.public_id, name: profile.program.name }
        : null,
      interests: target.user_interest.map((i) => i.interest),
    };
  }
}

// public: every logged-in user. school: members of the same school whose
// e-mail is verified, so that typing an address of the domain is not enough.
// private: the owner only.
function canSee(
  target: { id: number; visibility: string; school_id: number | null },
  viewerId: number,
  viewer: { school_id: number | null; email_verified_at: Date | null },
): boolean {
  if (target.id === viewerId) return true;
  switch (target.visibility) {
    case 'public':
      return true;
    case 'school':
      return (
        target.school_id !== null &&
        viewer.school_id === target.school_id &&
        viewer.email_verified_at !== null
      );
    default:
      return false;
  }
}
