import { ApiProperty } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayUnique, IsArray, IsInt } from 'class-validator';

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
  interestIds!: number[];
}
