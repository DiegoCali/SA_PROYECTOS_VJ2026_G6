import dotenv from 'dotenv';
import { testConnection } from './config/database.js';
import { startGrpcServer } from './controllers/grpc.controller.js';
import { startHealthServer } from './health/health.server.js';
import { logger } from './common/logger/logger.js';

dotenv.config();

const GRPC_PORT = parseInt(process.env.GRPC_PORT || '50053', 10);
const GRPC_HOST = process.env.GRPC_HOST || '0.0.0.0';
const HTTP_PORT = parseInt(process.env.HTTP_PORT || '3003', 10);

async function bootstrap() {
  try {
    logger.setContext('Bootstrap');
    logger.info('starting', { grpcHost: GRPC_HOST, grpcPort: GRPC_PORT, httpPort: HTTP_PORT });

    await testConnection();

    await startGrpcServer(GRPC_PORT, GRPC_HOST);

    startHealthServer(HTTP_PORT, GRPC_HOST);

    logger.info('catalog-service started');
  } catch (error) {
    logger.error('failed to start catalog service', { err: error });
    process.exit(1);
  }
}

bootstrap();
