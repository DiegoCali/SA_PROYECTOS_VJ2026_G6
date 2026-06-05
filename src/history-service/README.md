# history-service

Microservicio de Historial de Reproducción. Gestiona el progreso de visualización de contenidos (películas/series) por perfil, permitiendo reanudar reproducciones, listar "Seguir Viendo" y guardar progreso periódicamente.

## Stack

- **Lenguaje:** Go 1.22
- **Comunicación:** gRPC (Protocol Buffers)
- **Base de datos:** PostgreSQL 15 (UPSERT con `ON CONFLICT`)
- **Sin ORM**, SQL directo

## Estructura del proyecto

```
src/history-service/
├── cmd/
│   └── server/
│       └── main.go              # Punto de entrada, inicializa servidores gRPC + HTTP health
├── internal/
│   ├── client/
│   │   └── catalog_client.go    # Cliente gRPC para consultar metadata al Catálogo
│   ├── config/
│   │   └── config.go            # Carga de configuración desde variables de entorno
│   ├── database/
│   │   └── postgres.go          # Conexión a PostgreSQL (sin ORM, raw SQL)
│   ├── pb/
│   │   ├── catalogo/            # Código generado de content_metadata.proto
│   │   └── historial/           # Código generado de playback_history.proto
│   ├── repository/
│   │   └── history_repo.go      # Capa de acceso a datos (sentencias SQL)
│   ├── server/
│   │   └── grpc.go              # Implementación del servidor gRPC (handler)
│   └── service/
│       └── history_service.go   # Lógica de negocio (orquesta repo + client)
├── ddl/
│   └── init.sql                 # DDL: tabla historial_reproduccion + índices
├── .dockerignore
├── .env.example
├── docker-compose.yml
├── Dockerfile
├── go.mod
├── go.sum
└── README.md
```

## DDL — PostgreSQL

Tabla principal con soporte para UPSERT mediante índice funcional:

```sql
CREATE TABLE historial_reproduccion (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    perfil_id           UUID NOT NULL,
    contenido_id        UUID NOT NULL,
    episodio_id         UUID,
    progreso_segundos   INTEGER NOT NULL DEFAULT 0,
    completado          BOOLEAN NOT NULL DEFAULT FALSE,
    ultima_reproduccion_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Índice funcional para UPSERT (maneja NULL en episodio_id para películas)
CREATE UNIQUE INDEX uq_historial_reproduccion_progreso
    ON historial_reproduccion (
        perfil_id, contenido_id,
        COALESCE(episodio_id, '00000000-0000-0000-0000-000000000000'::uuid)
    );

-- Índice parcial para "Seguir Viendo" (excluye completados)
CREATE INDEX idx_historial_reproduccion_perfil_ultima
    ON historial_reproduccion (perfil_id, ultima_reproduccion_en DESC)
    WHERE completado = FALSE;
```

## Contratos gRPC

Los `.proto` compartidos están en `src/protobufs/historial-catalogo/`:

| Archivo | Descripción |
|---------|-------------|
| `playback_history.proto` | API del HistoryService (consumido por API Gateway) |
| `content_metadata.proto` | API del CatalogService (consumido por HistoryService) |

### HistoryService

```protobuf
service HistoryService {
  rpc GetPlaybackProgress(GetPlaybackProgressRequest) returns (PlaybackPoint);
  rpc ListRecentHistory(ListRecentHistoryRequest) returns (ListRecentHistoryResponse);
  rpc SaveProgress(SaveProgressRequest) returns (SaveProgressResponse);
}
```

## Puertos

| Puerto | Protocolo | Uso |
|--------|-----------|-----|
| 50051  | gRPC      | API del HistoryService |
| 8080   | HTTP      | Health check (`/health`) |

## Comandos para iniciar

```bash
# 1. Inicializar módulo Go (solo primera vez)
cd src/history-service
go mod init history-service

# 2. Generar código desde protos (requiere protoc + plugins)
protoc --go_out=./internal/pb --go-grpc_out=./internal/pb \
  --proto_path=../../protobufs/historial-catalogo \
  ../../protobufs/historial-catalogo/playback_history.proto \
  ../../protobufs/historial-catalogo/content_metadata.proto

# 3. Descargar dependencias
go mod tidy

# 4. Compilar
go build ./cmd/server

# 5. Ejecutar
./server

# O con Docker Compose
docker-compose up -d --build
```

## Variables de entorno

| Variable | Default | Descripción |
|----------|---------|-------------|
| `DATABASE_URL` | `postgres://postgres:password@db:5432/history_service_db?sslmode=disable` | Conexión a PostgreSQL |
| `GRPC_PORT` | `50051` | Puerto del servidor gRPC |
| `HTTP_PORT` | `8080` | Puerto del health check HTTP |
| `CATALOG_ADDR` | `catalog-service:50052` | Dirección del CatalogService |
| `ENV` | `local` | Entorno (local, staging, prod) |
