import { ApiProperty } from '@nestjs/swagger';

export class SchoolDto {
  @ApiProperty({ format: 'uuid', description: 'Public id of the school.' })
  id!: string;

  @ApiProperty({ example: 'Epitech Lyon' })
  name!: string;
}

export class ProgramDto {
  @ApiProperty({ format: 'uuid', description: 'Public id of the program.' })
  id!: string;

  @ApiProperty({ example: 'MSc Pro' })
  name!: string;
}
