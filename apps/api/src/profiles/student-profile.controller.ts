import { Controller, Get, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CurrentUserId, SessionGuard } from '../auth/session.guard';
import { StudentProfileDto } from './dto/student-profile.dto';
import { StudentProfileService } from './student-profile.service';

@ApiTags('profiles')
@ApiBearerAuth()
@UseGuards(SessionGuard)
@Controller('me/student-profile')
export class StudentProfileController {
  constructor(private readonly profiles: StudentProfileService) {}

  @Get()
  @ApiOkResponse({ type: StudentProfileDto })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid session.' })
  @ApiForbiddenResponse({
    description: 'The current terms of use are not accepted yet.',
  })
  @ApiNotFoundResponse({ description: 'The student path was not chosen.' })
  get(@CurrentUserId() userId: number): Promise<StudentProfileDto> {
    return this.profiles.get(userId);
  }
}
