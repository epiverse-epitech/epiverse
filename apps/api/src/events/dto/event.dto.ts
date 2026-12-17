import { ApiProperty } from '@nestjs/swagger';
import { event_status } from '../../generated/prisma/client';

export class EventCategoryDto {
  @ApiProperty({ example: 'workshop' })
  slug!: string;

  @ApiProperty({ example: 'Atelier' })
  name!: string;
}

export class EventDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Atelier Git' })
  name!: string;

  @ApiProperty({ type: String, nullable: true })
  description!: string | null;

  @ApiProperty({ type: EventCategoryDto })
  category!: EventCategoryDto;

  @ApiProperty({ format: 'date-time' })
  startsAt!: string;

  @ApiProperty({ format: 'date-time' })
  endsAt!: string;

  @ApiProperty({ type: String, nullable: true })
  location!: string | null;

  @ApiProperty()
  isOnline!: boolean;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Number of places. null: no limit.',
  })
  capacity!: number | null;

  @ApiProperty({ enum: event_status, enumName: 'EventStatus' })
  status!: event_status;
}

export class EventListDto {
  @ApiProperty({ type: [EventDto] })
  items!: EventDto[];

  @ApiProperty({
    description: 'Number of events matching the filters, across all pages.',
  })
  total!: number;
}
