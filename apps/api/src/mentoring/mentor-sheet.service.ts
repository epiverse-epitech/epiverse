import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MentorSheetDto, PutMentorSheetDto } from './dto/mentor-sheet.dto';

// Role given to anyone who publishes a mentor sheet. Mentoring is voluntary
// (FR-MEN-001): no approval is needed.
export const MENTOR_ROLE = 'mentor';

const SHEET = {
  headline: true,
  bio: true,
  is_available: true,
  max_mentees: true,
} as const;

type SheetRow = {
  headline: string | null;
  bio: string | null;
  is_available: boolean;
  max_mentees: number | null;
};

const toDto = (row: SheetRow): MentorSheetDto => ({
  headline: row.headline ?? '',
  bio: row.bio ?? '',
  isAvailable: row.is_available,
  maxMentees: row.max_mentees,
});

@Injectable()
export class MentorSheetService {
  constructor(private readonly prisma: PrismaService) {}

  async get(userId: number): Promise<MentorSheetDto> {
    const row = await this.prisma.mentor_profile.findUnique({
      where: { user_id: userId },
      select: SHEET,
    });
    if (!row) {
      throw new NotFoundException('No mentor profile');
    }
    return toDto(row);
  }

  // Creates or replaces the sheet and gives the mentor role, in one transaction.
  async put(userId: number, sheet: PutMentorSheetDto): Promise<MentorSheetDto> {
    const data = {
      headline: sheet.headline,
      bio: sheet.bio,
      is_available: sheet.isAvailable ?? true,
      max_mentees: sheet.maxMentees ?? null,
      updated_at: new Date(),
    };
    const row = await this.prisma.$transaction(async (tx) => {
      const role = await tx.role.upsert({
        where: { name: MENTOR_ROLE },
        create: { name: MENTOR_ROLE, description: 'Mentor' },
        update: {},
        select: { id: true },
      });
      await tx.user_role.upsert({
        where: { user_id_role_id: { user_id: userId, role_id: role.id } },
        create: { user_id: userId, role_id: role.id },
        update: {},
      });
      return tx.mentor_profile.upsert({
        where: { user_id: userId },
        create: { user_id: userId, ...data },
        update: data,
        select: SHEET,
      });
    });
    return toDto(row);
  }

  // Deletes the sheet, its requests and the mentor role. To stop for a while
  // instead, set isAvailable to false.
  async delete(userId: number): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.mentor_profile.deleteMany({
        where: { user_id: userId },
      });
      if (count === 0) {
        throw new NotFoundException('No mentor profile');
      }
      await tx.user_role.deleteMany({
        where: { user_id: userId, role: { name: MENTOR_ROLE } },
      });
    });
  }
}
