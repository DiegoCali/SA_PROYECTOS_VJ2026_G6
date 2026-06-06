export default () => ({
  fxService: {
    host: process.env.FX_SERVICE_HOST || 'localhost',
    port: parseInt(process.env.FX_SERVICE_PORT, 10) || 50056,
  },
  authService: {
    host: process.env.AUTH_SERVICE_HOST || 'localhost',
    port: parseInt(process.env.AUTH_SERVICE_PORT, 10) || 50051,
  },
  subscriptionService: {
    host: process.env.SUBSCRIPTION_SERVICE_HOST || 'localhost',
    port: parseInt(process.env.SUBSCRIPTION_SERVICE_PORT, 10) || 50052,
  },
  ratingService: {
    host: process.env.RATING_SERVICE_HOST || 'localhost',
    port: parseInt(process.env.RATING_SERVICE_PORT, 10) || 50055,
  },
  http: {
    port: parseInt(process.env.HTTP_PORT, 10) || 3000,
  },
});
