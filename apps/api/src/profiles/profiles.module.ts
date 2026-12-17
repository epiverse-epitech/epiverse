import { Module } from '@nestjs/common';
import { InterestsController } from './interests.controller';
import { InterestsService } from './interests.service';
import { StudentProfileController } from './student-profile.controller';
import { StudentProfileService } from './student-profile.service';
import { StudentsController } from './students.controller';
import { StudentsService } from './students.service';

@Module({
  controllers: [
    StudentProfileController,
    InterestsController,
    StudentsController,
  ],
  providers: [StudentProfileService, InterestsService, StudentsService],
})
export class ProfilesModule {}
