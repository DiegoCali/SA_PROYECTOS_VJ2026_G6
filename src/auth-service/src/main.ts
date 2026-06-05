import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { join } from 'path';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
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

  console.log(`auth-service HTTP escuchando en puerto ${httpPort}`);
  console.log(`auth-service gRPC escuchando en ${grpcHost}:${grpcPort}`);
}

bootstrap();
