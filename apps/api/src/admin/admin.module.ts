import { Module } from '@nestjs/common';
import { AdminRecruitersController } from './admin-recruiters.controller';
import { AdminRecruitersService } from './admin-recruiters.service';
import { AdminUsersController } from './admin-users.controller';
import { AdminUsersService } from './admin-users.service';

@Module({
  controllers: [AdminUsersController, AdminRecruitersController],
  providers: [AdminUsersService, AdminRecruitersService],
})
export class AdminModule {}
