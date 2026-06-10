import { Module } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { join } from 'path';
import { SubscriptionController } from './controllers/subscription.controller.js';
import { SubscriptionService } from './services/subscription.service.js';
import { FxClientService } from './services/fx-client.service.js';
import { NotificationClientService } from './services/notification-client.service.js';

@Module({
  imports: [
    ClientsModule.registerAsync([
      {
        name: 'FX_SERVICE',
        imports: [ConfigModule],
        inject: [ConfigService],
        useFactory: (configService: ConfigService) => ({
          transport: Transport.GRPC,
          options: {
            package: 'fx',
            protoPath: join(__dirname, '..', 'proto', 'fx_service.proto'),
            url: `${configService.get<string>('fxService.host')}:${configService.get<number>('fxService.port')}`,
          },
        }),
      },
      {
        name: 'NOTIFICATION_SERVICE',
        imports: [ConfigModule],
        inject: [ConfigService],
        useFactory: (configService: ConfigService) => ({
          transport: Transport.GRPC,
          options: {
            package: 'notification',
            protoPath: join(__dirname, '..', 'proto', 'notification.proto'),
            url: `${configService.get<string>('notificationService.host')}:${configService.get<number>('notificationService.port')}`,
          },
        }),
      },
    ]),
  ],
  controllers: [SubscriptionController],
  providers: [SubscriptionService, FxClientService, NotificationClientService],
  exports: [SubscriptionService],
})
export class SubscriptionModule {}
