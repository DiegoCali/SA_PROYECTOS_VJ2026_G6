import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { ConfigService } from '@nestjs/config';
import { join } from 'path';
import { AppModule } from './app.module';
import { logger } from './common/logger/logger';
import { JsonNestLogger } from './common/logger/nest-logger';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  app.useLogger(new JsonNestLogger());
  const configService = app.get(ConfigService);

  const grpcPort = configService.get<number>('grpc.port');
  const grpcHost = configService.get<string>('grpc.host');
  const httpPort = configService.get<number>('http.port');

  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.GRPC,
    options: {
      package: 'watchparty',
      protoPath: join(__dirname, 'proto/watch-party.proto'),
      url: `${grpcHost}:${grpcPort}`,
      loader: {
        keepCase: false,
        longs: String,
        enums: String,
        defaults: true,
        oneofs: true,
      },
    },
  });

  await app.startAllMicroservices();
  await app.listen(httpPort);

  logger.setContext('Bootstrap');
  logger.info('watch-party-service listening', { httpPort, grpcHost, grpcPort });
}

bootstrap();

