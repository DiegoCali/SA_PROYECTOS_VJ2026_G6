import { Module } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { join } from 'path';
import { AuthClientController } from './controllers/auth-client.controller';
import { AuthClientService } from './services/auth-client.service';

@Module({
  imports: [
    ClientsModule.registerAsync([
      {
        name: 'AUTH_SERVICE',
        imports: [ConfigModule],
        inject: [ConfigService],
        useFactory: (configService: ConfigService) => ({
          transport: Transport.GRPC,
          options: {
            package: 'auth',
            protoPath: join(__dirname, '..', 'proto', 'auth.proto'),
            url: `${configService.get<string>('authService.host')}:${configService.get<number>('authService.port')}`,
          },
        }),
      },
    ]),
  ],
  controllers: [AuthClientController],
  providers: [AuthClientService],
  exports: [AuthClientService],
})
export class AuthClientModule {}
