import { Module } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { join } from 'path';
import { FxClientController } from './controllers/fx-client.controller';
import { FxClientService } from './services/fx-client.service';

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
    ]),
  ],
  controllers: [FxClientController],
  providers: [FxClientService],
})
export class FxClientModule {}
