# history-service

Microservicio de Historial de Reproducción. Gestiona el progreso de visualización de contenidos (películas/series) por perfil.

## Stack

- **Lenguaje:** Go 1.22
- **Comunicación:** gRPC (Protocol Buffers)
- **Base de datos:** PostgreSQL 15 (UPSERT con `ON CONFLICT`)
- **Sin ORM**, SQL directo

## Patrón de conexión — API Gateway

El API Gateway se conecta al history-service mediante **cliente gRPC**:

```typescript
{
  transport: Transport.GRPC,
  options: {
    package: 'historial',
    protoPath: join(__dirname, 'proto', 'history_service.proto'),
    url: `${HISTORY_SERVICE_HOST}:${HISTORY_SERVICE_PORT}`,
  },
}
```

| Puerto | Protocolo | Uso |
|--------|-----------|-----|
| 50051  | gRPC | API + health check |

## Contrato gRPC

Compartido en `src/protobufs/history_service.proto` (mismo nivel que `auth.proto`, `fx_service.proto`):

```protobuf
package historial;

service HistoryService {
  rpc GetPlaybackProgress(GetPlaybackProgressRequest) returns (PlaybackPoint);
  rpc ListRecentHistory(ListRecentHistoryRequest) returns (ListRecentHistoryResponse);
  rpc SaveProgress(SaveProgressRequest) returns (SaveProgressResponse);
}
```

## Estructura del proyecto

```
src/history-service/
├── cmd/server/main.go        # Entry point: servidor gRPC
├── internal/
│   ├── client/catalog_client.go    # Cliente gRPC al CatalogService
│   ├── config/config.go            # Config (GRPC_HOST, GRPC_PORT)
│   ├── database/postgres.go        # Conexión PostgreSQL (raw SQL)
│   ├── pb/historial/               # Generado de history_service.proto
│   ├── repository/history_repo.go  # Interfaz Repository + struct
│   ├── server/grpc.go              # Handler gRPC (HistoryServiceServer)
│   └── service/history_service.go  # Lógica de negocio
├── ddl/init.sql                   # Tabla, índices, triggers, procedures
├── scripts/generate-proto.sh      # Genera código Go desde proto
├── docker-compose.yml
├── Dockerfile
├── .env.example / .env.docker.example
├── go.mod / go.sum
└── README.md
```

## Variables de entorno

| Variable | Default | Descripción |
|----------|---------|-------------|
| `GRPC_HOST` | `0.0.0.0` | Interfaz del servidor gRPC |
| `GRPC_PORT` | `50051` | Puerto del servidor gRPC |
| `DATABASE_URL` | `postgres://postgres:password@db:5432/history_service_db?sslmode=disable` | Conexión a PostgreSQL |
| `CATALOG_ADDR` | `catalog-service:50052` | Dirección del CatalogService |

## Comandos

```bash
# 1. Generar código Go desde proto
cd src/history-service
sh scripts/generate-proto.sh

# 2. Descargar dependencias
go mod tidy

# 3. Compilar
go build ./cmd/server

# 4. Ejecutar (requiere PostgreSQL)
./server

# O con Docker Compose
docker-compose up -d --build
```

## Cómo probar

```bash
grpcurl -plaintext -d '{
  "perfil_id": "11111111-1111-1111-1111-111111111111",
  "contenido_id": "22222222-2222-2222-2222-222222222222"
}' localhost:50051 historial.HistoryService/GetPlaybackProgress

grpcurl -plaintext -d '{
  "perfil_id": "11111111-1111-1111-1111-111111111111",
  "contenido_id": "22222222-2222-2222-2222-222222222222",
  "progreso_segundos": 450,
  "completado": false
}' localhost:50051 historial.HistoryService/SaveProgress

grpcurl -plaintext -d '{
  "perfil_id": "11111111-1111-1111-1111-111111111111",
  "limit": 5
}' localhost:50051 historial.HistoryService/ListRecentHistory
```
