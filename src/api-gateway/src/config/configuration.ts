export default () => ({
  fxService: {
    host: process.env.FX_SERVICE_HOST || 'localhost',
    port: parseInt(process.env.FX_SERVICE_PORT, 10) || 50056,
  },
  http: {
    port: parseInt(process.env.HTTP_PORT, 10) || 3000,
  },
});
