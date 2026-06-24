import { Module } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { join } from 'path';
import { RecommendationClientController } from './controllers/recommendation-client.controller';
import { RecommendationClientService } from './services/recommendation-client.service';

@Module({
  imports: [
    ClientsModule.registerAsync([
      {
        name: 'RECOMMENDATION_SERVICE',
        imports: [ConfigModule],
        inject: [ConfigService],
        useFactory: (configService: ConfigService) => ({
          transport: Transport.GRPC,
          options: {
            package: 'recommendation',
            protoPath: join(__dirname, '..', 'proto', 'recommendation.proto'),
            url: `${configService.get<string>('recommendationService.host')}:${configService.get<number>('recommendationService.port')}`,
          },
        }),
      },
    ]),
  ],
  controllers: [RecommendationClientController],
  providers: [RecommendationClientService],
})
export class RecommendationClientModule {}
