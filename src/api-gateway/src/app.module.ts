import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import configuration from './config/configuration';
import { FxClientModule } from './fx-client/fx-client.module';
import { AuthClientModule } from './auth-client/auth-client.module';
import { SubscriptionClientModule } from './subscription-client/subscription-client.module';
import { RatingClientModule } from './rating-client/rating-client.module';
import { CatalogClientModule } from './catalog-client/catalog-client.module.js';
import { HistoryClientModule } from './history-client/history-client.module.js';
import { HealthModule } from './health/health.module';
import { AdminModule } from './admin/admin.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
    }),
    FxClientModule,
    AuthClientModule,
    SubscriptionClientModule,
    RatingClientModule,
    CatalogClientModule,
    HistoryClientModule,
    HealthModule,
    AdminModule,
  ],
})
export class AppModule {}
