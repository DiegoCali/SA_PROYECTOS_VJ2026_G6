import { Module } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { join } from 'path';
import { WatchPartyGateway } from './gateways/watch-party.gateway.js';
import { WatchPartyClientService } from './services/watch-party-client.service.js';

@Module({
  imports: [
    ClientsModule.registerAsync([
      {
        name: 'WATCH_PARTY_SERVICE',
        imports: [ConfigModule],
        inject: [ConfigService],
        useFactory: (configService: ConfigService) => ({
          transport: Transport.GRPC,
          options: {
            package: 'watchparty',
            protoPath: join(__dirname, '..', 'proto', 'watch-party.proto'),
            url: `${configService.get<string>('watchPartyService.host')}:${configService.get<number>('watchPartyService.port')}`,
            loader: {
              keepCase: false,
              longs: String,
              enums: String,
              defaults: true,
              oneofs: true,
            },
          },
        }),
      },
    ]),
  ],
  providers: [WatchPartyGateway, WatchPartyClientService],
})
export class WatchPartyModule {}
