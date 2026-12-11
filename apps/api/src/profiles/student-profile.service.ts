import { Injectable, NotFoundException } from '@nestjs/common';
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
      },
    });
    if (!profile) {
      throw new NotFoundException(NO_PROFILE);
    }
    return {
      yearLevel: profile.year_level,
      graduationYear: profile.graduation_year,
      city: profile.city,
      bio: profile.bio,
    };
  }

  // Saves only the fields sent; null clears a field.
  async update(
    userId: number,
    changes: UpdateStudentProfileDto,
  ): Promise<StudentProfileDto> {
    const { count } = await this.prisma.student_profile.updateMany({
      where: { user_id: userId },
      data: {
        year_level: changes.yearLevel,
        graduation_year: changes.graduationYear,
        city: changes.city,
        bio: changes.bio,
        updated_at: new Date(),
      },
    });
    if (count === 0) {
      throw new NotFoundException(NO_PROFILE);
    }
    return this.get(userId);
  }
}
