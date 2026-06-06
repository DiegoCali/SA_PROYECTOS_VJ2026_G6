# rating-service

Microservicio Python/gRPC para `CDU04 - Sistema de Calificaciones Dinámico`.

## Responsabilidades
- Registrar o actualizar calificaciones por perfil y contenido.
- Soportar estrellas (`1..5`) y recomendación (`pulgar arriba/abajo`).
- Calcular dinámicamente promedio de estrellas y porcentaje global de recomendación.
- Aislar la actividad por `profile_id`.

## Estructura
- `app/`: implementación Python del servidor gRPC.
- `proto/`: contrato gRPC local del servicio.
- `ddl/`: esquema y objetos programables de PostgreSQL.
- `Dockerfile`: imagen del servicio.
- `docker-compose.yml`: entorno local del microservicio.

## RPCs implementados
- `UpsertRating`
- `GetProfileRating`
- `GetContentSummary`
- `GetContentSummaries`
- `DeleteRating`

## Ejecución
```bash
docker-compose up --build
```

Puerto gRPC local: `50055`
