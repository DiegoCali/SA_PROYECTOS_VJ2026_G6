import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { join } from 'path';
import { AppModule } from './app.module';
import { logger } from './common/logger/logger';
import { JsonNestLogger } from './common/logger/nest-logger';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  app.useLogger(new JsonNestLogger());

  const configService = app.get(ConfigService);
  const grpcHost = configService.get<string>('grpc.host');
  const grpcPort = configService.get<number>('grpc.port');
  const httpPort = configService.get<number>('http.port');

  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.GRPC,
    options: {
      package: 'auth',
      protoPath: join(__dirname, 'proto/auth.proto'),
      url: `${grpcHost}:${grpcPort}`,
    },
  });

  await app.startAllMicroservices();
  await app.listen(httpPort);

  logger.setContext('Bootstrap');
  logger.info('auth-service listening', { httpPort, grpcHost, grpcPort });
}

bootstrap();

