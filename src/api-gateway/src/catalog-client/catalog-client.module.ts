import { Module } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { join } from 'path';
import { CatalogClientController } from './controllers/catalog-client.controller.js';
import { CatalogClientService } from './services/catalog-client.service.js';
import { AuthClientModule } from '../auth-client/auth-client.module';

@Module({
  imports: [
    AuthClientModule,
    ClientsModule.registerAsync([
      {
        name: 'CATALOG_SERVICE',
        imports: [ConfigModule],
        inject: [ConfigService],
        useFactory: (configService: ConfigService) => ({
          transport: Transport.GRPC,
          options: {
            package: 'catalog',
            protoPath: join(__dirname, '..', 'proto', 'catalog_service.proto'),
            url: `${configService.get<string>('catalogService.host')}:${configService.get<number>('catalogService.port')}`,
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
  providers: [CatalogClientService],
  controllers: [CatalogClientController],
  exports: [CatalogClientService],
})
export class CatalogClientModule {}
