import { Module } from '@nestjs/common';
import { SchedulerService } from './scheduler.service';
import { CatalogClientModule } from '../../catalog-client/catalog-client.module';
import { AuthClientModule } from '../../auth-client/auth-client.module';
import { NotificationClientModule } from '../../notification-client/notification-client.module';

@Module({
  imports: [CatalogClientModule, AuthClientModule, NotificationClientModule],
  providers: [SchedulerService],
})
export class SchedulerModule {}
