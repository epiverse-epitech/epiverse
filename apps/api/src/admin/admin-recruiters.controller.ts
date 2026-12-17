import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { RequireRole, RolesGuard } from '../auth/roles.guard';
import { CurrentUserId, SessionGuard } from '../auth/session.guard';
import { RecruiterStatusDto } from '../recruiters/dto/recruiter.dto';
import { AdminRecruitersService } from './admin-recruiters.service';
import { RecruiterRequestDto } from './dto/recruiter-request.dto';

// Manual validation of recruiter accounts (#163): admin role only.
@ApiTags('admin')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Missing or invalid session.' })
@ApiForbiddenResponse({
  description: 'Not admin, terms not accepted, or one’s own request.',
})
@RequireRole('admin')
@UseGuards(SessionGuard, RolesGuard)
@Controller('admin/recruiter-requests')
export class AdminRecruitersController {
  constructor(private readonly recruiters: AdminRecruitersService) {}

  @Get()
  @ApiOkResponse({ type: [RecruiterRequestDto], description: 'Oldest first.' })
  pending(): Promise<RecruiterRequestDto[]> {
    return this.recruiters.pending();
  }

  @Post(':userId/approve')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: RecruiterStatusDto,
    description: 'company_rep given.',
  })
  @ApiNotFoundResponse({ description: 'No pending request for this account.' })
  approve(
    @CurrentUserId() adminId: number,
    @Param('userId', ParseUUIDPipe) userId: string,
  ): Promise<RecruiterStatusDto> {
    return this.recruiters.decide(adminId, userId, true);
  }

  @Post(':userId/reject')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: RecruiterStatusDto, description: 'Company detached.' })
  @ApiNotFoundResponse({ description: 'No pending request for this account.' })
  reject(
    @CurrentUserId() adminId: number,
    @Param('userId', ParseUUIDPipe) userId: string,
  ): Promise<RecruiterStatusDto> {
    return this.recruiters.decide(adminId, userId, false);
  }
}
