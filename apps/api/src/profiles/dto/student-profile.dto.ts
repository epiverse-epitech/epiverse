import { ApiProperty } from '@nestjs/swagger';

// Fields of the student profile that the student fills in. Empty (null) until
// then. The school and program link comes with the establishments (#155).
export class StudentProfileDto {
  @ApiProperty({ type: Number, nullable: true, example: 3 })
  yearLevel!: number | null;

  @ApiProperty({ type: Number, nullable: true, example: 2027 })
  graduationYear!: number | null;

  @ApiProperty({ type: String, nullable: true, example: 'Lyon' })
  city!: string | null;

  @ApiProperty({ type: String, nullable: true })
  bio!: string | null;
}
