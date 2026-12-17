import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { RequirePermission } from '../auth/permission.guard';
import { CurrentUserId, SessionGuard } from '../auth/session.guard';
import { CreateEventDto } from './dto/create-event.dto';
import { EventDto, EventListDto } from './dto/event.dto';
import { ListEventsQueryDto } from './dto/list-events-query.dto';
import { EventsService } from './events.service';

@ApiTags('events')
@Controller('events')
export class EventsController {
  constructor(private readonly events: EventsService) {}

  @RequirePermission('event.create')
  @Post()
  @ApiCreatedResponse({
    type: EventDto,
    description: 'Event created as a draft.',
  })
  @ApiBadRequestResponse({
    description:
      'Invalid field, unknown category, start in the past or end before the start.',
  })
  create(
    @CurrentUserId() userId: number,
    @Body() body: CreateEventDto,
  ): Promise<EventDto> {
    return this.events.create(userId, body);
  }

  @UseGuards(SessionGuard)
  @Get()
  @ApiBearerAuth()
  @ApiOkResponse({
    type: EventListDto,
    description: 'Published events that have not ended, soonest first.',
  })
  @ApiBadRequestResponse({ description: 'Invalid filter or page.' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid session.' })
  @ApiForbiddenResponse({ description: 'Terms of use not accepted.' })
  list(@Query() query: ListEventsQueryDto): Promise<EventListDto> {
    return this.events.list(query);
  }
}
