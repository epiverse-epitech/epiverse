import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  UseGuards,
} from '@nestjs/common';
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
import { PublicStudentProfileDto } from './dto/public-student-profile.dto';
import { StudentsService } from './students.service';

@ApiTags('profiles')
@ApiBearerAuth()
@UseGuards(SessionGuard)
@Controller('students')
export class StudentsController {
  constructor(private readonly students: StudentsService) {}

  @Get(':id')
  @ApiOkResponse({ type: PublicStudentProfileDto })
  @ApiBadRequestResponse({ description: 'The id is not a UUID.' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid session.' })
  @ApiForbiddenResponse({
    description: 'The current terms of use are not accepted yet.',
  })
  @ApiNotFoundResponse({
    description: 'Unknown student, or a profile this account may not see.',
  })
  view(
    @CurrentUserId() viewerId: number,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<PublicStudentProfileDto> {
    return this.students.view(viewerId, id);
  }
}
