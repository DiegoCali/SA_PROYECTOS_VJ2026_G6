import { Module } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { join } from 'path';
import { AuthController } from './controllers/auth.controller';
import { AuthService } from './services/auth.service';
import { DatabaseService } from './services/database.service';
import { NotificationClientService } from './services/notification-client.service';
import { SubscriptionClientService } from './services/subscription-client.service';

@Module({
  imports: [
    ClientsModule.registerAsync([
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
      {
        name: 'SUBSCRIPTION_SERVICE',
        imports: [ConfigModule],
        inject: [ConfigService],
        useFactory: (configService: ConfigService) => ({
          transport: Transport.GRPC,
          options: {
            package: 'subscription',
            protoPath: join(__dirname, '..', 'proto', 'subscription.proto'),
            url: `${configService.get<string>('subscriptionService.host')}:${configService.get<number>('subscriptionService.port')}`,
          },
        }),
      },
    ]),
  ],
  controllers: [AuthController],
  providers: [AuthService, DatabaseService, NotificationClientService, SubscriptionClientService],
})
export class AuthModule {}
