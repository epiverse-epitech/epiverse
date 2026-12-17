import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { RateLimitModule } from './security/rate-limit.module';
import { validateEnv } from './config/env.validation';
import { HealthModule } from './health/health.module';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { PathsModule } from './paths/paths.module';
import { ProfilesModule } from './profiles/profiles.module';
import { SchoolsModule } from './schools/schools.module';
import { MentoringModule } from './mentoring/mentoring.module';
import { AdminModule } from './admin/admin.module';
import { RecruitersModule } from './recruiters/recruiters.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      validate: validateEnv,
    }),
    RateLimitModule,
    PrismaModule,
    HealthModule,
    AuthModule,
    PathsModule,
    ProfilesModule,
    SchoolsModule,
    MentoringModule,
    AdminModule,
    RecruitersModule,
  ],
})
export class AppModule {}
