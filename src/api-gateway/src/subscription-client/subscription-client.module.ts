import { Module } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { join } from 'path';
import { SubscriptionClientController } from './controllers/subscription-client.controller.js';
import { SubscriptionClientService } from './services/subscription-client.service.js';

@Module({
  imports: [
    ClientsModule.registerAsync([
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
  providers: [SubscriptionClientService],
  controllers: [SubscriptionClientController],
  exports: [SubscriptionClientService],
})
export class SubscriptionClientModule {}
