export default () => ({
  fxApi: {
    baseUrl: process.env.FX_API_BASE_URL || 'https://open.er-api.com/v6/latest',
    timeout: parseInt(process.env.FX_API_TIMEOUT, 10) || 10000,
  },
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT, 10) || 6379,
    db: parseInt(process.env.REDIS_DB, 10) || 0,
    password: process.env.REDIS_PASSWORD || undefined,
  },
  cache: {
    ttl: parseInt(process.env.CACHE_TTL, 10) || 360,
    fallbackTtl: parseInt(process.env.FALLBACK_TTL, 10) || 86400,
  },
  grpc: {
    host: process.env.GRPC_HOST || '0.0.0.0',
    port: parseInt(process.env.GRPC_PORT, 10) || 50056,
  },
  http: {
    port: parseInt(process.env.HTTP_PORT, 10) || 3001,
  },
});
