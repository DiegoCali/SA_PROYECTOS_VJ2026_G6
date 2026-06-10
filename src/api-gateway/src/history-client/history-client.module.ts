import { Module } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { join } from 'path';
import { HistoryClientController } from './controllers/history-client.controller.js';
import { HistoryClientService } from './services/history-client.service.js';

@Module({
  imports: [
    ClientsModule.registerAsync([
      {
        name: 'HISTORY_SERVICE',
        imports: [ConfigModule],
        inject: [ConfigService],
        useFactory: (configService: ConfigService) => ({
          transport: Transport.GRPC,
          options: {
            package: 'historial',
            protoPath: join(__dirname, '..', 'proto', 'history_service.proto'),
            url: `${configService.get<string>('historyService.host')}:${configService.get<number>('historyService.port')}`,
            loader: {
              keepCase: true,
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
  providers: [HistoryClientService],
  controllers: [HistoryClientController],
})
export class HistoryClientModule {}
