import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class PartyDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  firstName!: string;

  @ApiProperty()
  lastName!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Shared only once the request is accepted.',
  })
  email!: string | null;
}

export class MentoringRequestDto {
  @ApiProperty()
  id!: number;

  @ApiProperty({
    enum: ['pending', 'accepted', 'declined', 'cancelled', 'completed'],
  })
  status!: string;

  @ApiProperty({ type: String, nullable: true })
  message!: string | null;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty({ type: Date, nullable: true })
  respondedAt!: Date | null;

  @ApiProperty({ type: PartyDto })
  mentor!: PartyDto;

  @ApiProperty({ type: PartyDto })
  mentee!: PartyDto;
}

export class MyMentoringRequestsDto {
  @ApiProperty({
    type: [MentoringRequestDto],
    description: 'Sent as a student, newest first.',
  })
  sent!: MentoringRequestDto[];

  @ApiProperty({
    type: [MentoringRequestDto],
    description: 'Received as a mentor, newest first.',
  })
  received!: MentoringRequestDto[];
}

export class SendMentoringRequestDto {
  @ApiPropertyOptional({ maxLength: 1000 })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() || null : value,
  )
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  message?: string | null;
}
