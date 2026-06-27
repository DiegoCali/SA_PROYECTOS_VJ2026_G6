import http from 'http';
import { collectDefaultMetrics, register } from 'prom-client';

let installed = false;
function ensureDefaults(): void {
  if (!installed) {
    collectDefaultMetrics({ register });
    installed = true;
  }
}

export function startHealthServer(port: number, host: string): void {
  ensureDefaults();

  const server = http.createServer((req, res) => {
    if (req.url === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ status: 'ok', service: 'catalog-service', version: '1.0.0' }));
    } else if (req.url === '/metrics') {
      register
        .metrics()
        .then((body) => {
          res.writeHead(200, { 'Content-Type': register.contentType });
          res.end(body);
        })
        .catch((err) => {
          res.writeHead(500, { 'Content-Type': 'text/plain' });
          res.end(`metrics error: ${err instanceof Error ? err.message : String(err)}`);
        });
    } else {
      res.writeHead(404);
      res.end();
    }
  });

  server.listen(port, host, () => {
    // eslint-disable-next-line no-console
    console.log(`Catalog health server running on ${host}:${port}`);
  });
}
