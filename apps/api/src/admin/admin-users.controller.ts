import {
  Body,
  Controller,
  DefaultValuePipe,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { RequireRole, RolesGuard } from '../auth/roles.guard';
import { CurrentUserId, SessionGuard } from '../auth/session.guard';
import { AdminUsersService } from './admin-users.service';
import {
  AdminUserDto,
  AdminUserPageDto,
  GrantRoleDto,
} from './dto/admin-user.dto';

// Bounds the page so the offset stays small for the database.
const MAX_PAGE = 10_000;

// Administration of accounts and roles (FR-ADM-001): admin role only.
@ApiTags('admin')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Missing or invalid session.' })
@ApiForbiddenResponse({
  description: 'Not admin, terms not accepted, or a change of one’s own roles.',
})
@RequireRole('admin')
@UseGuards(SessionGuard, RolesGuard)
@Controller('admin/users')
export class AdminUsersController {
  constructor(private readonly users: AdminUsersService) {}

  @Get()
  @ApiQuery({
    name: 'q',
    required: false,
    description: 'Part of an e-mail or a name.',
  })
  @ApiQuery({
    name: 'page',
    required: false,
    description: 'From 1; 50 accounts per page.',
  })
  @ApiOkResponse({ type: AdminUserPageDto })
  search(
    @Query('q') q?: string,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page = 1,
  ): Promise<AdminUserPageDto> {
    return this.users.search(
      typeof q === 'string' ? q : undefined,
      Math.min(Math.max(page, 1), MAX_PAGE),
    );
  }

  @Post(':id/roles')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: AdminUserDto })
  @ApiBadRequestResponse({
    description: 'Unknown role, or a role the user chooses.',
  })
  @ApiNotFoundResponse({ description: 'Unknown account.' })
  grant(
    @CurrentUserId() adminId: number,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: GrantRoleDto,
  ): Promise<AdminUserDto> {
    return this.users.change(adminId, id, body.role, true);
  }

  @Delete(':id/roles/:role')
  @ApiOkResponse({ type: AdminUserDto })
  @ApiBadRequestResponse({
    description: 'Unknown role, or a role the user chooses.',
  })
  @ApiNotFoundResponse({ description: 'Unknown account.' })
  revoke(
    @CurrentUserId() adminId: number,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('role') role: string,
  ): Promise<AdminUserDto> {
    return this.users.change(adminId, id, role, false);
  }
}
