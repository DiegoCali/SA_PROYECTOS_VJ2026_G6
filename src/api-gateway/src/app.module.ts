import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import configuration from './config/configuration';
import { FxClientModule } from './fx-client/fx-client.module';
import { AuthClientModule } from './auth-client/auth-client.module';
import { HealthModule } from './health/health.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
    }),
    FxClientModule,
    AuthClientModule,
    HealthModule,
  ],
})
export class AppModule {}
