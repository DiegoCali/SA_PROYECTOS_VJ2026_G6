export default () => ({
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT, 10) || 5432,
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'password',
    database: process.env.DB_NAME || 'subscription_service_db',
  },
  grpc: {
    host: process.env.GRPC_HOST || '0.0.0.0',
    port: parseInt(process.env.GRPC_PORT, 10) || 50052,
  },
  http: {
    port: parseInt(process.env.HTTP_PORT, 10) || 3002,
  },
  fxService: {
    host: process.env.FX_SERVICE_HOST || 'localhost',
    port: parseInt(process.env.FX_SERVICE_PORT, 10) || 50056,
    enabled: process.env.FX_SERVICE_ENABLED !== 'false',
  },
  notificationService: {
    host: process.env.NOTIFICATION_SERVICE_HOST || 'notification-service',
    port: parseInt(process.env.NOTIFICATION_SERVICE_PORT, 10) || 50054,
    enabled: process.env.NOTIFICATION_SERVICE_ENABLED !== 'false',
  },
});
