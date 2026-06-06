import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { join } from 'path';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);

  const grpcHost = configService.get<string>('grpc.host') || '0.0.0.0';
  const grpcPort = configService.get<number>('grpc.port') || 50054;
  const httpPort = configService.get<number>('http.port') || 3004;

  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.GRPC,
    options: {
      package: 'notification',
      protoPath: join(__dirname, 'proto/notification.proto'),
      url: `${grpcHost}:${grpcPort}`,
    },
  });

  await app.startAllMicroservices();
  await app.listen(httpPort);

  console.log(`notification-service HTTP escuchando en puerto ${httpPort}`);
  console.log(`notification-service gRPC escuchando en ${grpcHost}:${grpcPort}`);
}

bootstrap();
