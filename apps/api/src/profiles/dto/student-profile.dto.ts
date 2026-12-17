import { ApiProperty } from '@nestjs/swagger';
import { ProgramDto, SchoolDto } from '../../schools/dto/school.dto';

export const VISIBILITIES = ['public', 'school', 'private'] as const;
export type Visibility = (typeof VISIBILITIES)[number];

export class ProfileSchoolDto extends SchoolDto {
  @ApiProperty({
    description:
      'True once the e-mail address is verified: the school comes from its domain.',
  })
  verified!: boolean;
}

// Fields of the student profile. Empty (null) until the student fills them in.
// The school comes from the e-mail domain; the program is chosen in it (#155).
export class StudentProfileDto {
  @ApiProperty({ type: Number, nullable: true, example: 3 })
  yearLevel!: number | null;

  @ApiProperty({ type: Number, nullable: true, example: 2027 })
  graduationYear!: number | null;

  @ApiProperty({ type: String, nullable: true, example: 'Lyon' })
  city!: string | null;

  @ApiProperty({ type: String, nullable: true })
  bio!: string | null;

  @ApiProperty({ type: ProfileSchoolDto, nullable: true })
  school!: ProfileSchoolDto | null;

  @ApiProperty({ type: ProgramDto, nullable: true })
  program!: ProgramDto | null;

  @ApiProperty({
    enum: VISIBILITIES,
    description:
      'Who sees the profile: public = every logged-in user, school = verified members of the same school, private = nobody else (default).',
  })
  visibility!: Visibility;
}
