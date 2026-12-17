import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { MentorDto } from './dto/mentor.dto';
import {
  MentoringRequestDto,
  MyMentoringRequestsDto,
} from './dto/mentoring-request.dto';

type Tx = Prisma.TransactionClient;
type Action = 'accept' | 'decline' | 'cancel';

const UNKNOWN_MENTOR = 'Unknown mentor';
const UNKNOWN_REQUEST = 'Unknown mentoring request';

const MAX_QUERY_LENGTH = 100;

// Largest id of an integer column: a larger one cannot exist.
const MAX_ID = 2_147_483_647;
const MENTOR_FULL = 'This mentor does not take new mentees';

// Requests that still bind a mentor and a student.
const OPEN = ['pending', 'accepted'] as const;

// A mentor is shown and can be asked when the sheet is available, the account
// is active and the number of accepted mentees is under the maximum.
const isFull = (maxMentees: number | null, accepted: number): boolean =>
  maxMentees !== null && accepted >= maxMentees;

const ACTIVE_USER = { is_active: true, deleted_at: null };
const AVAILABLE = { is_available: true, users: ACTIVE_USER };
const availableMentor = (publicId: string) => ({
  is_available: true,
  users: { ...ACTIVE_USER, public_id: publicId },
});

const MENTOR = {
  headline: true,
  bio: true,
  max_mentees: true,
  users: { select: { public_id: true, first_name: true, last_name: true } },
  _count: {
    select: { mentoring_request: { where: { status: 'accepted' as const } } },
  },
} satisfies Prisma.mentor_profileSelect;

type MentorRow = Prisma.mentor_profileGetPayload<{ select: typeof MENTOR }>;

const toMentorDto = (row: MentorRow): MentorDto => ({
  id: row.users.public_id,
  firstName: row.users.first_name,
  lastName: row.users.last_name,
  headline: row.headline ?? '',
  bio: row.bio ?? '',
});

const hasRoom = (row: MentorRow): boolean =>
  !isFull(row.max_mentees, row._count.mentoring_request);

const PERSON = {
  public_id: true,
  first_name: true,
  last_name: true,
  email: true,
} as const;

const REQUEST = {
  id: true,
  status: true,
  message: true,
  created_at: true,
  responded_at: true,
  users: { select: PERSON },
  mentor_profile: { select: { users: { select: PERSON } } },
} as const;

type RequestRow = Prisma.mentoring_requestGetPayload<{
  select: typeof REQUEST;
}>;
type Person = RequestRow['users'];

// Contact details stay private until the mentor accepts (FR-MEN-003).
const party = (person: Person, shareEmail: boolean) => ({
  id: person.public_id,
  firstName: person.first_name,
  lastName: person.last_name,
  email: shareEmail ? person.email : null,
});

const toRequestDto = (row: RequestRow): MentoringRequestDto => {
  const accepted = row.status === 'accepted';
  return {
    id: row.id,
    status: row.status,
    message: row.message,
    createdAt: row.created_at,
    respondedAt: row.responded_at,
    mentor: party(row.mentor_profile.users, accepted),
    mentee: party(row.users, accepted),
  };
};

const audit = (tx: Tx, userId: number, action: string, requestId: number) =>
  tx.audit_log.create({
    data: {
      user_id: userId,
      action: `mentoring_request.${action}`,
      entity_type: 'mentoring_request',
      entity_id: requestId,
    },
  });

@Injectable()
export class MentoringService {
  constructor(private readonly prisma: PrismaService) {}

  // Explicit filter, fixed order by name (FR-MEN-002: no AI ranking).
  async listMentors(query?: string): Promise<MentorDto[]> {
    const words = query?.trim().slice(0, MAX_QUERY_LENGTH);
    const rows = await this.prisma.mentor_profile.findMany({
      where: {
        ...AVAILABLE,
        ...(words
          ? {
              OR: [
                { headline: { contains: words, mode: 'insensitive' } },
                { bio: { contains: words, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      select: MENTOR,
      orderBy: [
        { users: { last_name: 'asc' } },
        { users: { first_name: 'asc' } },
        { user_id: 'asc' },
      ],
    });
    return rows.filter(hasRoom).map(toMentorDto);
  }

  async getMentor(publicId: string): Promise<MentorDto> {
    const row = await this.prisma.mentor_profile.findFirst({
      where: availableMentor(publicId),
      select: MENTOR,
    });
    if (!row || !hasRoom(row)) {
      throw new NotFoundException(UNKNOWN_MENTOR);
    }
    return toMentorDto(row);
  }

  async send(
    menteeId: number,
    mentorPublicId: string,
    message: string | null | undefined,
  ): Promise<MentoringRequestDto> {
    const id = await this.prisma.$transaction(async (tx) => {
      const mentee = await tx.student_profile.findUnique({
        where: { user_id: menteeId },
        select: { user_id: true },
      });
      if (!mentee) {
        throw new ForbiddenException('Only students can request mentoring');
      }
      const mentor = await tx.mentor_profile.findFirst({
        where: availableMentor(mentorPublicId),
        select: { user_id: true, max_mentees: true },
      });
      if (!mentor) {
        throw new NotFoundException(UNKNOWN_MENTOR);
      }
      if (mentor.user_id === menteeId) {
        throw new BadRequestException('You cannot request yourself');
      }
      await this.checkNotFull(tx, mentor.user_id, mentor.max_mentees);
      const open = await tx.mentoring_request.count({
        where: {
          mentee_id: menteeId,
          mentor_id: mentor.user_id,
          status: { in: [...OPEN] },
        },
      });
      if (open > 0) {
        throw new ConflictException(
          'You already have an open request with this mentor',
        );
      }
      const created = await tx.mentoring_request.create({
        data: {
          mentee_id: menteeId,
          mentor_id: mentor.user_id,
          message: message ?? null,
        },
        select: { id: true },
      });
      await audit(tx, menteeId, 'created', created.id);
      return created.id;
    });
    return this.getRequest(id);
  }

  async mine(userId: number): Promise<MyMentoringRequestsDto> {
    const [sent, received] = await Promise.all(
      [{ mentee_id: userId }, { mentor_id: userId }].map((where) =>
        this.prisma.mentoring_request.findMany({
          where,
          select: REQUEST,
          orderBy: { id: 'desc' },
        }),
      ),
    );
    return {
      sent: sent.map(toRequestDto),
      received: received.map(toRequestDto),
    };
  }

  // The mentor accepts or declines; the student withdraws. Only a pending
  // request changes, and each change is written to the audit log.
  async act(
    userId: number,
    requestId: number,
    action: Action,
  ): Promise<MentoringRequestDto> {
    if (requestId > MAX_ID) {
      throw new NotFoundException(UNKNOWN_REQUEST);
    }
    await this.prisma.$transaction(async (tx) => {
      const asMentor = action !== 'cancel';
      const request = await tx.mentoring_request.findFirst({
        where: {
          id: requestId,
          ...(asMentor ? { mentor_id: userId } : { mentee_id: userId }),
        },
        select: {
          status: true,
          mentor_profile: { select: { user_id: true, max_mentees: true } },
        },
      });
      if (!request) {
        throw new NotFoundException(UNKNOWN_REQUEST);
      }
      if (action === 'accept') {
        await this.checkNotFull(tx, userId, request.mentor_profile.max_mentees);
      }
      const status =
        action === 'accept'
          ? 'accepted'
          : action === 'decline'
            ? 'declined'
            : 'cancelled';
      const now = new Date();
      const { count } = await tx.mentoring_request.updateMany({
        where: { id: requestId, status: 'pending' },
        data: {
          status,
          updated_at: now,
          ...(asMentor ? { responded_at: now } : {}),
        },
      });
      if (count === 0) {
        throw new ConflictException('This request is no longer pending');
      }
      await audit(tx, userId, status, requestId);
    });
    return this.getRequest(requestId);
  }

  private async checkNotFull(
    tx: Tx,
    mentorId: number,
    maxMentees: number | null,
  ) {
    if (maxMentees === null) return;
    const accepted = await tx.mentoring_request.count({
      where: { mentor_id: mentorId, status: 'accepted' },
    });
    if (isFull(maxMentees, accepted)) {
      throw new ConflictException(MENTOR_FULL);
    }
  }

  private async getRequest(id: number): Promise<MentoringRequestDto> {
    const row = await this.prisma.mentoring_request.findUniqueOrThrow({
      where: { id },
      select: REQUEST,
    });
    return toRequestDto(row);
  }
}
