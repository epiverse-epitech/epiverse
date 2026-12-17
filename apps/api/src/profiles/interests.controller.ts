import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CurrentUserId, SessionGuard } from '../auth/session.guard';
import { InterestDto } from './dto/interest.dto';
import { SetInterestsDto } from './dto/set-interests.dto';
import { InterestsService } from './interests.service';

@ApiTags('profiles')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Missing or invalid session.' })
@ApiForbiddenResponse({
  description: 'The current terms of use are not accepted yet.',
})
@UseGuards(SessionGuard)
@Controller()
export class InterestsController {
  constructor(private readonly interests: InterestsService) {}

  @Get('interests')
  @ApiOkResponse({ type: [InterestDto], description: 'Sorted by label.' })
  list(): Promise<InterestDto[]> {
    return this.interests.list();
  }

  @Get('me/interests')
  @ApiOkResponse({ type: [InterestDto], description: 'Sorted by label.' })
  mine(@CurrentUserId() userId: number): Promise<InterestDto[]> {
    return this.interests.mine(userId);
  }

  @Put('me/interests')
  @ApiOkResponse({ type: [InterestDto], description: 'The saved list.' })
  @ApiBadRequestResponse({
    description: 'Invalid list, or an id that does not exist.',
  })
  replace(
    @CurrentUserId() userId: number,
    @Body() body: SetInterestsDto,
  ): Promise<InterestDto[]> {
    return this.interests.replace(userId, body.interestIds);
  }
}
