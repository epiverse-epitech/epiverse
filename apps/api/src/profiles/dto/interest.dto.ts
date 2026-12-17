import { ApiProperty } from '@nestjs/swagger';

export class InterestDto {
  @ApiProperty({ example: 4 })
  id!: number;

  @ApiProperty({ example: 'Robotique' })
  label!: string;
}
