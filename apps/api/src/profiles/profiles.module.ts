import { Module } from '@nestjs/common';
import { InterestsController } from './interests.controller';
import { InterestsService } from './interests.service';
import { StudentProfileController } from './student-profile.controller';
import { StudentProfileService } from './student-profile.service';

@Module({
  controllers: [StudentProfileController, InterestsController],
  providers: [StudentProfileService, InterestsService],
})
export class ProfilesModule {}
