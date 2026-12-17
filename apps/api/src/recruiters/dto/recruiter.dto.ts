import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class CompanyDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Acme' })
  name!: string;
}

export class RecruiterStatusDto {
  @ApiProperty({
    enum: ['none', 'pending', 'approved'],
    description:
      'pending: waiting for an admin; the account has no recruiter rights yet.',
  })
  status!: 'none' | 'pending' | 'approved';

  @ApiProperty({ type: CompanyDto, nullable: true })
  company!: CompanyDto | null;
}

export class AskRecruiterDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Public id from GET /api/companies.',
  })
  @IsUUID()
  companyId!: string;
}
