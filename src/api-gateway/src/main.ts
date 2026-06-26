import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module';
import { logger } from './common/logger/logger';
import { JsonNestLogger } from './common/logger/nest-logger';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  app.useLogger(new JsonNestLogger());
  const configService = app.get(ConfigService);
  const port = configService.get<number>('http.port');
  const allowedOrigins = (
    configService.get<string>('CORS_ALLOWED_ORIGINS') || ''
  )
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.enableCors({
    origin: allowedOrigins.length > 0 ? allowedOrigins : true,
    credentials: true,
  });

  app.setGlobalPrefix('api');
  await app.listen(port);
  logger.setContext('Bootstrap');
  logger.info('api-gateway listening', { port, allowedOrigins });
}

bootstrap();

