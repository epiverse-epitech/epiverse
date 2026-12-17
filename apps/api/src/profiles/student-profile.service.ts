import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { StudentProfileDto } from './dto/student-profile.dto';
import { UpdateStudentProfileDto } from './dto/update-student-profile.dto';

const NO_PROFILE = 'No student profile: choose the student path first';

@Injectable()
export class StudentProfileService {
  constructor(private readonly prisma: PrismaService) {}

  // The profile exists once the student path is chosen (POST /api/me/paths/student).
  async get(userId: number): Promise<StudentProfileDto> {
    const profile = await this.prisma.student_profile.findUnique({
      where: { user_id: userId },
      select: {
        year_level: true,
        graduation_year: true,
        city: true,
        bio: true,
        program: { select: { public_id: true, name: true } },
        users: {
          select: {
            visibility: true,
            email_verified_at: true,
            school: {
              select: {
                organisation: { select: { public_id: true, name: true } },
              },
            },
          },
        },
      },
    });
    if (!profile) {
      throw new NotFoundException(NO_PROFILE);
    }
    const school = profile.users.school?.organisation;
    return {
      yearLevel: profile.year_level,
      graduationYear: profile.graduation_year,
      city: profile.city,
      bio: profile.bio,
      school: school
        ? {
            id: school.public_id,
            name: school.name,
            verified: profile.users.email_verified_at !== null,
          }
        : null,
      program: profile.program
        ? { id: profile.program.public_id, name: profile.program.name }
        : null,
      visibility: profile.users.visibility,
    };
  }

  // Saves only the fields sent; null clears a field. On a refused program,
  // nothing is saved.
  async update(
    userId: number,
    changes: UpdateStudentProfileDto,
  ): Promise<StudentProfileDto> {
    await this.prisma.$transaction(async (tx) => {
      const programId =
        changes.programId == null
          ? changes.programId
          : await programOfOwnSchool(tx, userId, changes.programId);
      const { count } = await tx.student_profile.updateMany({
        where: { user_id: userId },
        data: {
          year_level: changes.yearLevel,
          graduation_year: changes.graduationYear,
          city: changes.city,
          bio: changes.bio,
          program_id: programId,
          updated_at: new Date(),
        },
      });
      if (count === 0) {
        throw new NotFoundException(NO_PROFILE);
      }
      if (changes.visibility !== undefined) {
        await tx.users.update({
          where: { id: userId },
          data: { visibility: changes.visibility, updated_at: new Date() },
        });
      }
    });
    return this.get(userId);
  }
}

// A student can only choose an open program of the school they belong to.
// Returns the internal id of the program.
async function programOfOwnSchool(
  tx: Prisma.TransactionClient,
  userId: number,
  programPublicId: string,
): Promise<number> {
  const user = await tx.users.findUniqueOrThrow({
    where: { id: userId },
    select: { school_id: true, student_profile: { select: { user_id: true } } },
  });
  if (!user.student_profile) {
    throw new NotFoundException(NO_PROFILE);
  }
  if (user.school_id === null) {
    throw new BadRequestException('Your account is not attached to a school');
  }
  const program = await tx.program.findUnique({
    where: { public_id: programPublicId },
    select: { id: true, school_id: true, is_active: true },
  });
  if (!program) {
    throw new BadRequestException('Unknown program');
  }
  if (program.school_id !== user.school_id) {
    throw new BadRequestException(
      'This program does not belong to your school',
    );
  }
  if (!program.is_active) {
    throw new BadRequestException('This program is not open');
  }
  return program.id;
}
