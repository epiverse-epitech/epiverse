import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { trim } from '../../auth/dto/transforms';

// Without an offset, the same text would mean a different instant depending
// on the time zone of the server.
const WITH_TIME_ZONE = /(Z|[+-]\d{2}:\d{2})$/;
const DATE_TIME_MESSAGE =
  '$property must be an ISO 8601 date-time with a time zone, e.g. 2027-01-15T18:00:00Z';

// Maximum lengths match the columns of the event table. The description is
// TEXT in the database: the limit here only keeps requests small.
export class CreateEventDto {
  @ApiProperty({ example: 'Atelier Git', maxLength: 255 })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name!: string;

  @ApiPropertyOptional({
    example: 'Branches, rebase et revues de code.',
    maxLength: 5000,
  })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(5000)
  description?: string;

  @ApiProperty({
    example: 'workshop',
    maxLength: 50,
    description: 'Slug of an existing event category.',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  category!: string;

  @ApiProperty({
    format: 'date-time',
    example: '2027-01-15T18:00:00Z',
    description: 'Must be in the future.',
  })
  @Matches(WITH_TIME_ZONE, { message: DATE_TIME_MESSAGE })
  @IsISO8601({ strict: true }, { message: DATE_TIME_MESSAGE })
  startsAt!: string;

  @ApiProperty({
    format: 'date-time',
    example: '2027-01-15T20:00:00Z',
    description: 'Must not be before startsAt.',
  })
  @Matches(WITH_TIME_ZONE, { message: DATE_TIME_MESSAGE })
  @IsISO8601({ strict: true }, { message: DATE_TIME_MESSAGE })
  endsAt!: string;

  @ApiPropertyOptional({ example: 'Salle 2', maxLength: 255 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(255)
  location?: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isOnline?: boolean;

  @ApiPropertyOptional({
    minimum: 1,
    maximum: 100_000,
    description: 'Number of places. Absent: no limit.',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100_000)
  capacity?: number;
}
