import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateEventDto } from './dto/create-event.dto';
import { EventDto, EventListDto } from './dto/event.dto';
import { ListEventsQueryDto } from './dto/list-events-query.dto';

// Columns sent to clients: the internal id and the author stay on the server.
const EVENT_FIELDS = {
  public_id: true,
  name: true,
  description: true,
  datetime_start: true,
  datetime_end: true,
  location: true,
  is_online: true,
  capacity: true,
  status: true,
  event_category: { select: { slug: true, name: true } },
} satisfies Prisma.eventSelect;

type EventRow = Prisma.eventGetPayload<{ select: typeof EVENT_FIELDS }>;

@Injectable()
export class EventsService {
  constructor(private readonly prisma: PrismaService) {}

  // A new event is a draft: publishing it is a separate step.
  async create(userId: number, body: CreateEventDto): Promise<EventDto> {
    const startsAt = new Date(body.startsAt);
    const endsAt = new Date(body.endsAt);
    if (startsAt <= new Date()) {
      throw new BadRequestException('startsAt must be in the future');
    }
    if (endsAt < startsAt) {
      throw new BadRequestException('endsAt must not be before startsAt');
    }
    const category = await this.prisma.event_category.findUnique({
      where: { slug: body.category },
      select: { id: true },
    });
    if (!category) {
      throw new BadRequestException('Unknown event category');
    }

    const event = await this.prisma.event.create({
      data: {
        name: body.name,
        // Optional texts left blank (trimmed to "") are stored as no text.
        description: body.description || null,
        location: body.location || null,
        event_category_id: category.id,
        created_by: userId,
        datetime_start: startsAt,
        datetime_end: endsAt,
        // The column is NOT NULL: a null sent by the client means "not online".
        is_online: body.isOnline ?? false,
        capacity: body.capacity,
      },
      select: EVENT_FIELDS,
    });
    return toEventDto(event);
  }

  // Published events that have not ended yet, soonest first.
  async list(query: ListEventsQueryDto): Promise<EventListDto> {
    const where: Prisma.eventWhereInput = {
      status: 'published',
      datetime_end: { gte: new Date() },
      ...(query.category && { event_category: { slug: query.category } }),
    };
    const [events, total] = await this.prisma.$transaction([
      this.prisma.event.findMany({
        where,
        select: EVENT_FIELDS,
        // The id breaks ties, so that pages never repeat or skip an event.
        orderBy: [{ datetime_start: 'asc' }, { id: 'asc' }],
        skip: query.offset,
        take: query.limit,
      }),
      this.prisma.event.count({ where }),
    ]);
    return { items: events.map(toEventDto), total };
  }

  // Any event except the drafts of other accounts, which get the same answer
  // as an unknown id so that their existence is not revealed.
  async findOne(publicId: string, userId: number): Promise<EventDto> {
    const event = await this.prisma.event.findFirst({
      where: {
        public_id: publicId,
        OR: [{ status: { not: 'draft' } }, { created_by: userId }],
      },
      select: EVENT_FIELDS,
    });
    if (!event) {
      throw new NotFoundException('Event not found');
    }
    return toEventDto(event);
  }
}

function toEventDto(event: EventRow): EventDto {
  return {
    id: event.public_id,
    name: event.name,
    description: event.description,
    category: event.event_category,
    startsAt: event.datetime_start.toISOString(),
    endsAt: event.datetime_end.toISOString(),
    location: event.location,
    isOnline: event.is_online,
    capacity: event.capacity,
    status: event.status,
  };
}
