import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import configuration from './config/configuration';
import { FxClientModule } from './fx-client/fx-client.module';
import { AuthClientModule } from './auth-client/auth-client.module';
import { SubscriptionClientModule } from './subscription-client/subscription-client.module';
import { RatingClientModule } from './rating-client/rating-client.module';
import { CatalogClientModule } from './catalog-client/catalog-client.module.js';
import { HistoryClientModule } from './history-client/history-client.module.js';
import { RecommendationClientModule } from './recommendation-client/recommendation-client.module';
import { NotificationClientModule } from './notification-client/notification-client.module';
import { HealthModule } from './health/health.module';
import { AdminModule } from './admin/admin.module';
import { SchedulerModule } from './admin/scheduler/scheduler.module';
import { WatchPartyModule } from './watch-party/watch-party.module';
import { DownloadModule } from './download/download.module';
import { MetricsModule } from './common/metrics/metrics.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
    }),
    ScheduleModule.forRoot(),
    MetricsModule,
    FxClientModule,
    AuthClientModule,
    SubscriptionClientModule,
    RatingClientModule,
    CatalogClientModule,
    HistoryClientModule,
    RecommendationClientModule,
    NotificationClientModule,
    HealthModule,
    AdminModule,
    SchedulerModule,
    WatchPartyModule,
    DownloadModule,
  ],
})
export class AppModule {}
