export default () => ({
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT, 10) || 6379,
    db: parseInt(process.env.REDIS_DB, 10) || 0,
    password: process.env.REDIS_PASSWORD || undefined,
  },
  room: {
    ttlSeconds: parseInt(process.env.ROOM_TTL_SECONDS, 10) || 6 * 60 * 60,
  },
  subscriptionService: {
    host: process.env.SUBSCRIPTION_SERVICE_HOST || 'localhost',
    port: parseInt(process.env.SUBSCRIPTION_SERVICE_PORT, 10) || 50052,
  },
  grpc: {
    host: process.env.GRPC_HOST || '0.0.0.0',
    port: parseInt(process.env.GRPC_PORT, 10) || 50058,
  },
  http: {
    port: parseInt(process.env.HTTP_PORT, 10) || 3005,
  },
});
