import { Module } from '@nestjs/common';
import { SchedulerService } from './scheduler.service';
import { CatalogClientModule } from '../../catalog-client/catalog-client.module';

@Module({
  imports: [CatalogClientModule],
  providers: [SchedulerService],
})
export class SchedulerModule {}
