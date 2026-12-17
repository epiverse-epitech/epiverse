import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

// The mentor sheet (FR-MEN-001): at least a theme and a description.
export class MentorSheetDto {
  @ApiProperty({ example: 'Backend and cloud careers', maxLength: 255 })
  headline!: string;

  @ApiProperty({ maxLength: 2000 })
  bio!: string;

  @ApiProperty({
    description:
      'False pauses the sheet: it is hidden and receives no request.',
  })
  isAvailable!: boolean;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Maximum of accepted mentees at a time; null = no limit.',
  })
  maxMentees!: number | null;
}

// Creates or replaces the sheet. Omitted optional fields take their default.
export class PutMentorSheetDto {
  @ApiProperty({ example: 'Backend and cloud careers', maxLength: 255 })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  headline!: string;

  @ApiProperty({ maxLength: 2000 })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  bio!: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isAvailable?: boolean;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    minimum: 1,
    maximum: 50,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(50)
  maxMentees?: number | null;
}
