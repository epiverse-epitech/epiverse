import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ProgramDto, SchoolDto } from './dto/school.dto';

@Injectable()
export class SchoolsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(): Promise<SchoolDto[]> {
    const schools = await this.prisma.organisation.findMany({
      where: { type: 'school', school: { isNot: null } },
      select: { public_id: true, name: true },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
    return schools.map((s) => ({ id: s.public_id, name: s.name }));
  }

  // Only open programs: a closed one is kept for the students who follow it,
  // but cannot be chosen any more.
  async programs(schoolPublicId: string): Promise<ProgramDto[]> {
    const school = await this.prisma.organisation.findFirst({
      where: { public_id: schoolPublicId, type: 'school' },
      select: {
        school: {
          select: {
            program: {
              where: { is_active: true },
              select: { public_id: true, name: true },
              orderBy: { name: 'asc' },
            },
          },
        },
      },
    });
    if (!school?.school) {
      throw new NotFoundException('Unknown school');
    }
    return school.school.program.map((p) => ({
      id: p.public_id,
      name: p.name,
    }));
  }
}
