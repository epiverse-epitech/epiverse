import { ApiProperty } from '@nestjs/swagger';
import { CompanyDto } from '../../recruiters/dto/recruiter.dto';

export class RequesterDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  email!: string;

  @ApiProperty()
  firstName!: string;

  @ApiProperty()
  lastName!: string;
}

export class RecruiterRequestDto {
  @ApiProperty({ type: RequesterDto })
  user!: RequesterDto;

  @ApiProperty({ type: CompanyDto })
  company!: CompanyDto;
}
