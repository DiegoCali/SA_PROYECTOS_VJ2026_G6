import { Module } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { join } from 'path';
import { RatingClientController } from './controllers/rating-client.controller';
import { RatingClientService } from './services/rating-client.service';

@Module({
  imports: [
    ClientsModule.registerAsync([
      {
        name: 'RATING_SERVICE',
        imports: [ConfigModule],
        inject: [ConfigService],
        useFactory: (configService: ConfigService) => ({
          transport: Transport.GRPC,
          options: {
            package: 'rating',
            protoPath: join(__dirname, '..', 'proto', 'rating.proto'),
            url: `${configService.get<string>('ratingService.host')}:${configService.get<number>('ratingService.port')}`,
          },
        }),
      },
    ]),
  ],
  controllers: [RatingClientController],
  providers: [RatingClientService],
})
export class RatingClientModule {}
