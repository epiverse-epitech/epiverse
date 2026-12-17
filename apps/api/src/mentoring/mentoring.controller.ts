import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CurrentUserId, SessionGuard } from '../auth/session.guard';
import { MentorSheetDto, PutMentorSheetDto } from './dto/mentor-sheet.dto';
import { MentorDto } from './dto/mentor.dto';
import {
  MentoringRequestDto,
  MyMentoringRequestsDto,
  SendMentoringRequestDto,
} from './dto/mentoring-request.dto';
import { MentorSheetService } from './mentor-sheet.service';
import { MentoringService } from './mentoring.service';

@ApiTags('mentoring')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Missing or invalid session.' })
@ApiForbiddenResponse({
  description: 'The current terms of use are not accepted yet.',
})
@UseGuards(SessionGuard)
@Controller()
export class MentoringController {
  constructor(
    private readonly sheets: MentorSheetService,
    private readonly mentoring: MentoringService,
  ) {}

  @Get('me/mentor-profile')
  @ApiOkResponse({ type: MentorSheetDto })
  @ApiNotFoundResponse({ description: 'No mentor sheet yet.' })
  getSheet(@CurrentUserId() userId: number): Promise<MentorSheetDto> {
    return this.sheets.get(userId);
  }

  @Put('me/mentor-profile')
  @ApiOkResponse({
    type: MentorSheetDto,
    description: 'Sheet created or replaced; the account gets the mentor role.',
  })
  @ApiBadRequestResponse({ description: 'Invalid or unknown field.' })
  putSheet(
    @CurrentUserId() userId: number,
    @Body() sheet: PutMentorSheetDto,
  ): Promise<MentorSheetDto> {
    return this.sheets.put(userId, sheet);
  }

  @Delete('me/mentor-profile')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({
    description: 'Sheet, its requests and the mentor role deleted.',
  })
  @ApiNotFoundResponse({ description: 'No mentor sheet.' })
  deleteSheet(@CurrentUserId() userId: number): Promise<void> {
    return this.sheets.delete(userId);
  }

  @Get('mentors')
  @ApiQuery({
    name: 'q',
    required: false,
    description: 'Words searched in the theme and description.',
  })
  @ApiOkResponse({
    type: [MentorDto],
    description: 'Available mentors, sorted by last then first name.',
  })
  listMentors(@Query('q') q?: string): Promise<MentorDto[]> {
    return this.mentoring.listMentors(typeof q === 'string' ? q : undefined);
  }

  @Get('mentors/:id')
  @ApiOkResponse({ type: MentorDto })
  @ApiNotFoundResponse({ description: 'Unknown or unavailable mentor.' })
  getMentor(@Param('id', ParseUUIDPipe) id: string): Promise<MentorDto> {
    return this.mentoring.getMentor(id);
  }

  @Post('mentors/:id/requests')
  @ApiCreatedResponse({ type: MentoringRequestDto })
  @ApiBadRequestResponse({
    description: 'Invalid message, or a request to oneself.',
  })
  @ApiNotFoundResponse({ description: 'Unknown or unavailable mentor.' })
  @ApiConflictResponse({
    description: 'An open request already exists, or the mentor is full.',
  })
  send(
    @CurrentUserId() userId: number,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: SendMentoringRequestDto,
  ): Promise<MentoringRequestDto> {
    return this.mentoring.send(userId, id, body.message);
  }

  @Get('me/mentoring-requests')
  @ApiOkResponse({ type: MyMentoringRequestsDto })
  mine(@CurrentUserId() userId: number): Promise<MyMentoringRequestsDto> {
    return this.mentoring.mine(userId);
  }

  @Post('mentoring-requests/:id/accept')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: MentoringRequestDto,
    description: 'E-mails are now shared.',
  })
  @ApiNotFoundResponse({
    description: 'Not a request received by this account.',
  })
  @ApiConflictResponse({
    description: 'Not pending any more, or the mentor is full.',
  })
  accept(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<MentoringRequestDto> {
    return this.mentoring.act(userId, id, 'accept');
  }

  @Post('mentoring-requests/:id/decline')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: MentoringRequestDto })
  @ApiNotFoundResponse({
    description: 'Not a request received by this account.',
  })
  @ApiConflictResponse({ description: 'Not pending any more.' })
  decline(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<MentoringRequestDto> {
    return this.mentoring.act(userId, id, 'decline');
  }

  @Post('mentoring-requests/:id/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: MentoringRequestDto })
  @ApiNotFoundResponse({ description: 'Not a request sent by this account.' })
  @ApiConflictResponse({ description: 'Not pending any more.' })
  cancel(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<MentoringRequestDto> {
    return this.mentoring.act(userId, id, 'cancel');
  }
}
