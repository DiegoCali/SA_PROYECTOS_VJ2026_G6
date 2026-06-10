import dotenv from 'dotenv';
import { testConnection } from './config/database.js';
import { startGrpcServer } from './controllers/grpc.controller.js';

dotenv.config();

const GRPC_PORT = parseInt(process.env.GRPC_PORT || '50053', 10);
const GRPC_HOST = process.env.GRPC_HOST || '0.0.0.0';

async function bootstrap() {
  try {
    await testConnection();
    console.log('Database connected successfully');

    await startGrpcServer(GRPC_PORT, GRPC_HOST);

    console.log(`Catalog service started`);
  } catch (error) {
    console.error('Failed to start catalog service:', error);
    process.exit(1);
  }
}

bootstrap();
