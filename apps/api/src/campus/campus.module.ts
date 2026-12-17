import { Module } from '@nestjs/common';
import { CampusGateway } from './campus.gateway';

@Module({ providers: [CampusGateway] })
export class CampusModule {}
