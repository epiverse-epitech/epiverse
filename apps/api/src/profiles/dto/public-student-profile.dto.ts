import { ApiProperty } from '@nestjs/swagger';
import { ProgramDto, SchoolDto } from '../../schools/dto/school.dto';
import { InterestDto } from './interest.dto';

// What others see of a student, when the visibility allows it. No e-mail.
export class PublicStudentProfileDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  firstName!: string;

  @ApiProperty()
  lastName!: string;

  @ApiProperty({ type: Number, nullable: true })
  yearLevel!: number | null;

  @ApiProperty({ type: Number, nullable: true })
  graduationYear!: number | null;

  @ApiProperty({ type: String, nullable: true })
  city!: string | null;

  @ApiProperty({ type: String, nullable: true })
  bio!: string | null;

  @ApiProperty({ type: SchoolDto, nullable: true })
  school!: SchoolDto | null;

  @ApiProperty({ type: ProgramDto, nullable: true })
  program!: ProgramDto | null;

  @ApiProperty({ type: [InterestDto] })
  interests!: InterestDto[];
}
