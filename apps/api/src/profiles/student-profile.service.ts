import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { StudentProfileDto } from './dto/student-profile.dto';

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
      throw new NotFoundException(
        'No student profile: choose the student path first',
      );
    }
    return {
      yearLevel: profile.year_level,
      graduationYear: profile.graduation_year,
      city: profile.city,
      bio: profile.bio,
    };
  }
}
