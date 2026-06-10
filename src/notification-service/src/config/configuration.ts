const parseBoolean = (value: string | undefined, defaultValue: boolean) => {
  if (value === undefined) {
    return defaultValue;
  }

  return value === 'true';
};

const parseNumber = (value: string | undefined, defaultValue: number) => {
  const parsed = parseInt(value || '', 10);
  return Number.isNaN(parsed) ? defaultValue : parsed;
};

export default () => {
  const smtpPort = parseNumber(process.env.SMTP_PORT || process.env.EMAIL_PORT, 587);

  return {
    db: {
      host: process.env.DB_HOST || 'localhost',
      port: parseNumber(process.env.DB_PORT, 5432),
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'password',
      database: process.env.DB_NAME || 'notification_service_db',
    },
    grpc: {
      host: process.env.GRPC_HOST || '0.0.0.0',
      port: parseNumber(process.env.GRPC_PORT, 50054),
    },
    http: {
      port: parseNumber(process.env.HTTP_PORT || process.env.PORT, 3004),
    },
    authService: {
      host: process.env.AUTH_SERVICE_HOST || 'auth-service',
      port: parseNumber(process.env.AUTH_SERVICE_PORT, 50051),
      enabled: (process.env.AUTH_SERVICE_ENABLED || 'true') === 'true',
    },
    smtp: {
      host: process.env.SMTP_HOST || process.env.EMAIL_HOST || 'smtp.gmail.com',
      port: smtpPort,
      secure: parseBoolean(process.env.SMTP_SECURE, smtpPort === 465),
      user: process.env.SMTP_USER || process.env.EMAIL_USER || '',
      password: process.env.SMTP_PASSWORD || process.env.EMAIL_PASSWORD || '',
      from: process.env.SMTP_FROM || process.env.EMAIL_FROM || process.env.SMTP_USER || process.env.EMAIL_USER || '',
      connectionTimeout: parseNumber(process.env.SMTP_CONNECTION_TIMEOUT, 10000),
      greetingTimeout: parseNumber(process.env.SMTP_GREETING_TIMEOUT, 10000),
      socketTimeout: parseNumber(process.env.SMTP_SOCKET_TIMEOUT, 15000),
    },
  };
};
