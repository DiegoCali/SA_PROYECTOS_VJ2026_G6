export default () => ({
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT, 10) || 5432,
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'password',
    database: process.env.DB_NAME || 'auth_service_db',
  },
  grpc: {
    host: process.env.GRPC_HOST || '0.0.0.0',
    port: parseInt(process.env.GRPC_PORT, 10) || 50051,
  },
  http: {
    port: parseInt(process.env.HTTP_PORT || process.env.PORT, 10) || 3000,
  },
  jwt: {
    secret: process.env.JWT_SECRET || 'dev-auth-secret-change-me',
    expiresInSeconds: parseInt(process.env.JWT_EXPIRES_SECONDS, 10) || 86400,
    issuer: process.env.JWT_ISSUER || 'quetxal-auth-service',
    audience: process.env.JWT_AUDIENCE || 'quetxal-services',
  },
  session: {
    cookieName: process.env.SESSION_COOKIE_NAME || 'qtv_session',
    secure: (process.env.SESSION_COOKIE_SECURE || 'true') === 'true',
    sameSite: process.env.SESSION_COOKIE_SAMESITE || 'Strict',
  },
  notificationService: {
    host: process.env.NOTIFICATION_SERVICE_HOST || 'notification-service',
    port: parseInt(process.env.NOTIFICATION_SERVICE_PORT, 10) || 50054,
    enabled: (process.env.NOTIFICATION_SERVICE_ENABLED || 'true') === 'true',
  },
  subscriptionService: {
    host: process.env.SUBSCRIPTION_SERVICE_HOST || 'subscription-service',
    port: parseInt(process.env.SUBSCRIPTION_SERVICE_PORT, 10) || 50052,
    enabled: (process.env.SUBSCRIPTION_SERVICE_ENABLED || 'true') === 'true',
  },
});
