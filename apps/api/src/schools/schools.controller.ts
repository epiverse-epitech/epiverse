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
import { SessionGuard } from '../auth/session.guard';
import { ProgramDto, SchoolDto } from './dto/school.dto';
import { SchoolsService } from './schools.service';

@ApiTags('schools')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Missing or invalid session.' })
@ApiForbiddenResponse({
  description: 'The current terms of use are not accepted yet.',
})
@UseGuards(SessionGuard)
@Controller('schools')
export class SchoolsController {
  constructor(private readonly schools: SchoolsService) {}

  @Get()
  @ApiOkResponse({ type: [SchoolDto], description: 'Sorted by name.' })
  list(): Promise<SchoolDto[]> {
    return this.schools.list();
  }

  @Get(':id/programs')
  @ApiOkResponse({
    type: [ProgramDto],
    description: 'Open programs of the school, sorted by name.',
  })
  @ApiBadRequestResponse({ description: 'The id is not a UUID.' })
  @ApiNotFoundResponse({ description: 'Unknown school.' })
  programs(@Param('id', ParseUUIDPipe) id: string): Promise<ProgramDto[]> {
    return this.schools.programs(id);
  }
}
