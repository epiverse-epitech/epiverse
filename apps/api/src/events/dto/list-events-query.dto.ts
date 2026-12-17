import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { toStrictInteger } from '../../config/env.validation';

// Query values arrive as text: only plain digits become numbers, anything
// else ("2.5", "-1", "abc") is left as is and refused by IsInt.
export class ListEventsQueryDto {
  @ApiPropertyOptional({
    example: 'workshop',
    maxLength: 50,
    description: 'Slug of an event category.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  category?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 20 })
  @Transform(toStrictInteger)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 20;

  @ApiPropertyOptional({ minimum: 0, maximum: 10_000, default: 0 })
  @Transform(toStrictInteger)
  @IsInt()
  @Min(0)
  @Max(10_000)
  offset: number = 0;
}
