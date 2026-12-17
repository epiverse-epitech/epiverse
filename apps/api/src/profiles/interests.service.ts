import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { InterestDto } from './dto/interest.dto';

const BY_LABEL = { label: 'asc' } as const;

@Injectable()
export class InterestsService {
  constructor(private readonly prisma: PrismaService) {}

  // The interests one can choose. They come from the seed data.
  list(): Promise<InterestDto[]> {
    return this.prisma.interest.findMany({
      select: { id: true, label: true },
      orderBy: BY_LABEL,
    });
  }

  mine(userId: number): Promise<InterestDto[]> {
    return this.prisma.interest.findMany({
      where: { user_interest: { some: { user_id: userId } } },
      select: { id: true, label: true },
      orderBy: BY_LABEL,
    });
  }

  // Replaces the whole list in one transaction: on an unknown id, nothing changes.
  async replace(userId: number, interestIds: number[]): Promise<InterestDto[]> {
    await this.prisma.$transaction(async (tx) => {
      const known = await tx.interest.findMany({
        where: { id: { in: interestIds } },
        select: { id: true },
      });
      const knownIds = new Set(known.map((i) => i.id));
      const unknown = interestIds.find((id) => !knownIds.has(id));
      if (unknown !== undefined) {
        throw new BadRequestException(`Unknown interest: ${unknown}`);
      }
      await tx.user_interest.deleteMany({ where: { user_id: userId } });
      await tx.user_interest.createMany({
        data: interestIds.map((id) => ({ user_id: userId, interest_id: id })),
      });
    });
    return this.mine(userId);
  }
}
