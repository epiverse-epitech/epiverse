import { Module } from '@nestjs/common';
import { MentorSheetService } from './mentor-sheet.service';
import { MentoringController } from './mentoring.controller';
import { MentoringService } from './mentoring.service';

@Module({
  controllers: [MentoringController],
  providers: [MentorSheetService, MentoringService],
})
export class MentoringModule {}
