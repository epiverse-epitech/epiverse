import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CurrentUserId, SessionGuard } from '../auth/session.guard';
import { StudentProfileDto } from './dto/student-profile.dto';
import { UpdateStudentProfileDto } from './dto/update-student-profile.dto';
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

  @Patch()
  @ApiOkResponse({ type: StudentProfileDto, description: 'The saved profile.' })
  @ApiBadRequestResponse({ description: 'A field is invalid or unknown.' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid session.' })
  @ApiForbiddenResponse({
    description: 'The current terms of use are not accepted yet.',
  })
  @ApiNotFoundResponse({ description: 'The student path was not chosen.' })
  update(
    @CurrentUserId() userId: number,
    @Body() changes: UpdateStudentProfileDto,
  ): Promise<StudentProfileDto> {
    return this.profiles.update(userId, changes);
  }
}
