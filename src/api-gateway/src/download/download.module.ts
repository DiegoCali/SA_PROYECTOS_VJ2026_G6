import { Module } from '@nestjs/common';
import { SubscriptionClientModule } from '../subscription-client/subscription-client.module.js';
import { DownloadController } from './download.controller';

@Module({
  imports: [SubscriptionClientModule],
  controllers: [DownloadController],
})
export class DownloadModule {}
