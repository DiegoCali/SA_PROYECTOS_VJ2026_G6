# api-gateway

NestJS 11 API Gateway REST para el stack FX. Recibe peticiones HTTP, las traduce a llamadas **gRPC** y las reenvía al `fx-service`. No contiene lógica de negocio propia.

## Rol en la arquitectura

```
[Cliente REST] --HTTP:3000--> [api-gateway] --gRPC:50056--> [fx-service]
```

## Endpoints REST

### `GET /api/fx-service/exchange-rate/:from/:to`

Tasa de cambio entre dos monedas.

```bash
curl http://localhost:3000/api/fx-service/exchange-rate/USD/GTQ
```

```json
{
  "fromCurrency": "USD",
  "toCurrency": "GTQ",
  "rate": 7.85,
  "timestamp": 1700000000,
  "fromCache": false,
  "isFallback": false
}
```

### `GET /api/fx-service/multiple-rates/:base?targets=A,B,C`

Tasas de una moneda base contra múltiples objetivos.

```bash
curl "http://localhost:3000/api/fx-service/multiple-rates/USD?targets=EUR,MXN,GTQ"
```

```json
{
  "baseCurrency": "USD",
  "rates": {
    "EUR": 0.92,
    "MXN": 17.5,
    "GTQ": 7.85
  },
  "timestamp": 1700000000,
  "fromCache": false,
  "isFallback": false
}
```

### `GET /api/fx-service/convert?from=X&to=Y&amount=N`

Convierte un monto de una moneda a otra.

```bash
curl "http://localhost:3000/api/fx-service/convert?from=USD&to=GTQ&amount=1500"
```

```json
{
  "fromCurrency": "USD",
  "toCurrency": "GTQ",
  "originalAmount": 1500,
  "convertedAmount": 11775,
  "rate": 7.85,
  "timestamp": 1700000000,
  "fromCache": false,
  "isFallback": false
}
```

### Health

| Endpoint | Respuesta |
|----------|-----------|
| `GET /api/health` | `{ status: "ok", service: "api-gateway", version: "1.0.0" }` |
| `GET /api` | Descripción y lista de endpoints disponibles |

## Variables de entorno

| Variable | Default | Descripción |
|----------|---------|-------------|
| `HTTP_PORT` | `3000` | Puerto HTTP |
| `FX_SERVICE_HOST` | `localhost` | Host del fx-service |
| `FX_SERVICE_PORT` | `50056` | Puerto gRPC del fx-service |

Copiar `.env.example` → `.env` para desarrollo local, o `.env.docker.example` → `.env.docker` para Docker Compose.

## Desarrollo local

Requiere `fx-service` corriendo y accesible en `FX_SERVICE_HOST:FX_SERVICE_PORT`.

```bash
npm install
npm run start:dev        # watch mode
npm run build            # compila a dist/
npm run lint             # ESLint + Prettier fix
npm test                 # unit tests
npm run test:cov         # cobertura
npm run test:e2e         # tests e2e
npx jest --testPathPattern="fx-client.service.spec"   # un archivo específico
npx jest -t "nombre del test"                          # un test específico
```

Para levantar el stack completo con Docker, ver el [README raíz](../../README.md).
