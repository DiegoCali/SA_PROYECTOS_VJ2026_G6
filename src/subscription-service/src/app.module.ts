import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import configuration from './config/configuration.js';
import { DatabaseModule } from './database/database.module.js';
import { SubscriptionModule } from './subscription/subscription.module.js';
import { HealthModule } from './health/health.module.js';
import { MetricsModule } from './common/metrics/metrics.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
    }),
    DatabaseModule,
    SubscriptionModule,
    HealthModule,
    MetricsModule,
  ],
})
export class AppModule {}
