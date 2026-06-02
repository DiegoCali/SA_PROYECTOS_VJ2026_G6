# fx-service

Microservicio NestJS 11 de conversión de divisas. Expone una interfaz **gRPC** para ser consumida por el `api-gateway` y usa **Redis** como caché de tasas con estrategia de dos niveles.

## Rol en la arquitectura

```
[api-gateway] --gRPC:50056--> [fx-service] --> [Redis :6379]
                                    |
                              open.er-api.com
```

## Interfaz gRPC

Protocolo definido en `src/proto/fx_service.proto` — package `fx`, service `FXService`.

| RPC | Request | Response adicional |
|-----|---------|-------------------|
| `GetExchangeRate` | `from_currency`, `to_currency` | `rate`, `timestamp`, `from_cache`, `is_fallback` |
| `GetMultipleRates` | `base_currency`, `target_currencies[]` | `rates` (map), `timestamp`, `from_cache`, `is_fallback` |
| `ConvertAmount` | `from_currency`, `to_currency`, `amount` | `original_amount`, `converted_amount`, `rate`, `timestamp`, `from_cache`, `is_fallback` |

Los campos proto usan `snake_case`; NestJS los mapea a `camelCase` en TypeScript.

## Estrategia de caché

1. **Redis** `rates:{BASE}` — TTL primario (default 6 min): consulta rápida
2. **API externa** `open.er-api.com` — si no hay caché válido
3. **Redis** `backup:{BASE}` — TTL largo (default 24h): si la API falla

Cuando se usa el respaldo, la respuesta incluye `is_fallback: true` y `from_cache: true`.

## Endpoints HTTP (health)

| Endpoint | Respuesta |
|----------|-----------|
| `GET /health` | `{ status: "ok", service: "fx-service", version: "1.0.0" }` |
| `GET /` | Descripción del servicio |

## Variables de entorno

| Variable | Default | Descripción |
|----------|---------|-------------|
| `GRPC_HOST` | `0.0.0.0` | Host del servidor gRPC |
| `GRPC_PORT` | `50056` | Puerto gRPC |
| `HTTP_PORT` | `3001` | Puerto HTTP (health) |
| `REDIS_HOST` | `localhost` | Host Redis |
| `REDIS_PORT` | `6379` | Puerto Redis |
| `REDIS_DB` | `0` | Base de datos Redis |
| `REDIS_PASSWORD` | — | Contraseña Redis (opcional) |
| `FX_API_BASE_URL` | `https://open.er-api.com/v6/latest` | URL base de la API de tasas |
| `FX_API_TIMEOUT` | `10000` | Timeout de la API externa (ms) |
| `CACHE_TTL` | `360` | TTL caché primario (segundos) |
| `FALLBACK_TTL` | `86400` | TTL caché de respaldo (segundos) |

## Desarrollo local

Requiere Redis corriendo en `localhost:6379`.

```bash
npm install
npm run start:dev        # watch mode
npm run build            # compila a dist/
npm run lint             # ESLint + Prettier fix
npm test                 # unit tests
npm run test:cov         # cobertura
npm run test:e2e         # tests e2e
npx jest --testPathPattern="fx.service.spec"   # un archivo específico
npx jest -t "nombre del test"                  # un test específico
```

Para levantar el stack completo con Docker, ver el [README raíz](../../README.md).
