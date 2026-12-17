import { ApiProperty } from '@nestjs/swagger';

// A mentor as other users see it: no e-mail before a request is accepted.
export class MentorDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  firstName!: string;

  @ApiProperty()
  lastName!: string;

  @ApiProperty()
  headline!: string;

  @ApiProperty()
  bio!: string;
}
