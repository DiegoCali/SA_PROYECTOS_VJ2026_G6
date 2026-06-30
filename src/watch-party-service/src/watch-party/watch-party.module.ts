import { Module } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { join } from 'path';
import { WatchPartyController } from './controllers/watch-party.controller';
import { WatchPartyService } from './services/watch-party.service';
import { RoomEventsService } from './services/room-events.service';
import { SubscriptionClientService } from './services/subscription-client.service';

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
  controllers: [WatchPartyController],
  providers: [WatchPartyService, RoomEventsService, SubscriptionClientService],
})
export class WatchPartyModule {}
