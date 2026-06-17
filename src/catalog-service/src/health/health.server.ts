import http from 'http';

export function startHealthServer(port: number, host: string): void {
  const server = http.createServer((_req, res) => {
    if (_req.url === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ status: 'ok', service: 'catalog-service', version: '1.0.0' }));
    } else {
      res.writeHead(404);
      res.end();
    }
  });

  server.listen(port, host, () => {
    console.log(`Catalog health server running on ${host}:${port}`);
  });
}
