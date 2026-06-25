export default () => ({
  authService: {
    host: process.env.AUTH_SERVICE_HOST || 'localhost',
    port: parseInt(process.env.AUTH_SERVICE_PORT, 10) || 50051,
  },
  subscriptionService: {
    host: process.env.SUBSCRIPTION_SERVICE_HOST || 'localhost',
    port: parseInt(process.env.SUBSCRIPTION_SERVICE_PORT, 10) || 50052,
  },
  catalogService: {
    host: process.env.CATALOG_SERVICE_HOST || 'localhost',
    port: parseInt(process.env.CATALOG_SERVICE_PORT, 10) || 50053,
  },
  historyService: {
    host: process.env.HISTORY_SERVICE_HOST || 'localhost',
    port: parseInt(process.env.HISTORY_SERVICE_PORT, 10) || 50057,
  },
  ratingService: {
    host: process.env.RATING_SERVICE_HOST || 'localhost',
    port: parseInt(process.env.RATING_SERVICE_PORT, 10) || 50055,
  },
  fxService: {
    host: process.env.FX_SERVICE_HOST || 'localhost',
    port: parseInt(process.env.FX_SERVICE_PORT, 10) || 50056,
  },
  recommendationService: {
    host: process.env.RECOMMENDATION_SERVICE_HOST || 'localhost',
    port: parseInt(process.env.RECOMMENDATION_SERVICE_PORT, 10) || 50059,
  },
  notificationService: {
    host: process.env.NOTIFICATION_SERVICE_HOST || 'localhost',
    port: parseInt(process.env.NOTIFICATION_SERVICE_PORT, 10) || 50054,
  },
  watchPartyService: {
    host: process.env.WATCH_PARTY_SERVICE_HOST || 'localhost',
    port: parseInt(process.env.WATCH_PARTY_SERVICE_PORT, 10) || 50058,
  },
  http: {
    port: parseInt(process.env.HTTP_PORT, 10) || 3000,
  },
});
