import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsInt,
  Max,
} from 'class-validator';

export const MAX_INTERESTS = 20;

export class SetInterestsDto {
  @ApiProperty({
    type: [Number],
    example: [4, 7],
    maxItems: MAX_INTERESTS,
    description:
      'Ids from GET /api/interests. Replaces the current list; an empty list clears it.',
  })
  @IsArray()
  @ArrayMaxSize(MAX_INTERESTS)
  @ArrayUnique()
  @IsInt({ each: true })
  // Largest id of an integer column: a larger one would make the query fail.
  @Max(2_147_483_647, { each: true })
  interestIds!: number[];
}
