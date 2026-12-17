import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { VISIBILITIES, type Visibility } from './student-profile.dto';

// Trims text; blank text clears the field, like null.
const trimToNull = ({ value }: { value: unknown }): unknown => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
};

// Every field is optional: a missing field is kept, null clears it.
export class UpdateStudentProfileDto {
  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    minimum: 1,
    maximum: 8,
    example: 3,
    description: 'Year of study, from 1 to 8.',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(8)
  yearLevel?: number | null;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    minimum: 2000,
    maximum: 2100,
    example: 2027,
  })
  @IsOptional()
  @IsInt()
  @Min(2000)
  @Max(2100)
  graduationYear?: number | null;

  // Matches the city column (100 characters).
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    maxLength: 100,
    example: 'Lyon',
  })
  @Transform(trimToNull)
  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 2000 })
  @Transform(trimToNull)
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  bio?: string | null;

  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    nullable: true,
    description:
      'Public id of an open program of the own school (GET /api/schools/{id}/programs).',
  })
  @IsOptional()
  @IsUUID()
  programId?: string | null;

  // Not nullable: the column always has a value.
  @ApiPropertyOptional({ enum: VISIBILITIES })
  @ValidateIf((o: UpdateStudentProfileDto) => o.visibility !== undefined)
  @IsIn(VISIBILITIES)
  visibility?: Visibility;
}
