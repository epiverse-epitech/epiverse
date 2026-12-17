import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CurrentUserId, SessionGuard } from '../auth/session.guard';
import {
  AskRecruiterDto,
  CompanyDto,
  RecruiterStatusDto,
} from './dto/recruiter.dto';
import { RecruitersService } from './recruiters.service';

@ApiTags('paths')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Missing or invalid session.' })
@ApiForbiddenResponse({
  description: 'The current terms of use are not accepted yet.',
})
@UseGuards(SessionGuard)
@Controller()
export class RecruitersController {
  constructor(private readonly recruiters: RecruitersService) {}

  @Get('companies')
  @ApiOkResponse({ type: [CompanyDto], description: 'Sorted by name.' })
  companies(): Promise<CompanyDto[]> {
    return this.recruiters.companies();
  }

  @Get('me/paths/recruiter')
  @ApiOkResponse({ type: RecruiterStatusDto })
  status(@CurrentUserId() userId: number): Promise<RecruiterStatusDto> {
    return this.recruiters.status(userId);
  }

  @Post('me/paths/recruiter')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: RecruiterStatusDto,
    description: 'Request recorded; an admin must approve it (#163).',
  })
  @ApiBadRequestResponse({
    description: 'Unknown company, or an e-mail outside its domain.',
  })
  @ApiConflictResponse({
    description: 'A request is already pending or approved.',
  })
  ask(
    @CurrentUserId() userId: number,
    @Body() body: AskRecruiterDto,
  ): Promise<RecruiterStatusDto> {
    return this.recruiters.ask(userId, body.companyId);
  }
}
