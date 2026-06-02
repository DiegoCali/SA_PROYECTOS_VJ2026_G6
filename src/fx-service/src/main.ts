import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { ConfigService } from '@nestjs/config';
import { join } from 'path';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);

  const grpcPort = configService.get<number>('grpc.port');
  const grpcHost = configService.get<string>('grpc.host');
  const httpPort = configService.get<number>('http.port');

  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.GRPC,
    options: {
      package: 'fx',
      protoPath: join(__dirname, 'proto/fx_service.proto'),
      url: `${grpcHost}:${grpcPort}`,
    },
  });

  await app.startAllMicroservices();
  await app.listen(httpPort);

  console.log(`fx-service HTTP escuchando en puerto ${httpPort}`);
  console.log(`fx-service gRPC escuchando en ${grpcHost}:${grpcPort}`);
}

bootstrap();
