import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import configuration from './config/configuration';
import { FxModule } from './fx/fx.module';
import { HealthModule } from './health/health.module';
import { MetricsModule } from './common/metrics/metrics.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
    }),
    FxModule,
    HealthModule,
    MetricsModule,
  ],
})
export class AppModule {}
