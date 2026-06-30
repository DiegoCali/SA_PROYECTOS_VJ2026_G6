# Cómo agregar un nuevo servicio al deploy local

Tutorial para integrar un nuevo microservicio en `deployment/local/docker-compose.yml`. El compose es **pull-only**: el servicio nuevo debe tener su imagen en DockerHub bajo `docker.io/<DOCKERHUB_USERNAME>/<svc>:<IMAGE_TAG>` antes de hacer push a `develop`.

---

## Prerrequisitos

El servicio nuevo ya existe como código en `src/<svc>/` con:

- `Dockerfile` funcional (build + push a DockerHub en `develop`).
- `.env.example` con los defaults (DB_HOST, GRPC_PORT, etc.).
- Opcional: `ddl/init.sql` con el DDL PostgreSQL.

Imagen pusheada a DockerHub con los tags `<github-sha>` y `develop` (lo hace `ci.yml` → job `build-push`).

---

## Diagrama de decisión

```
            ┌──────────────────────────────────────┐
            │ ¿Qué tipo de servicio es el nuevo?  │
            └─────────────┬────────────────────────┘
                          │
   ┌──────────────────────┼──────────────────────┐
   │                      │                      │
   ▼                      ▼                      ▼
frontend             backend                gateway
nginx                (microservicio)         HTTP
(UI web)                                       (BFF)
   │                      │                      │
   │                      ├──► usa Postgres? ─► variante "backend con DB"
   │                      ├──► usa Redis?    ─► variante "backend con cache"
   │                      └──► usa SMTP?     ─► (sumar a backend con DB)
   │
   └──► variante "frontend"

¿Usa storage S3-compatible? → sumar a "gateway"
```

Reglas rápidas:

| Si tu servicio… | Variante |
|---|---|
| Sirve HTML/JS al navegador | frontend |
| Consume Postgres | backend con DB |
| Consume Redis | backend con cache |
| Sirve API HTTP centralizada con storage | gateway |
| No encaja en ninguna | backend puro stateless (similar a backend con cache, sin Redis) |

---

## Snippets por variante

> Todos los snippets son para pegar dentro de `deployment/local/docker-compose.yml` bajo `services:`. Reemplaza `<svc>` por el nombre real (sin guiones bajos, con guiones si aplica: `auth-service`, `watch-party-service`, etc.). Reemplaza `<grpc-port>` y `<http-port>` por los puertos que expone el contenedor.

### Variante 1: backend con DB (caso `auth-service` / `catalog-service` / cualquier servicio con Postgres)

```yaml
  <svc>:
    image: ${IMAGE_REPOSITORY}/<svc>:${IMAGE_TAG}
    container_name: quetxal-<svc>
    env_file: ../../src/<svc>/.env.example
    environment:
      - DB_HOST=<svc>-db
      - DB_PORT=5432
      - DB_USER=postgres
      - DB_PASSWORD=${DB_PASSWORD}
      - DB_NAME=<svc>_db
      - GRPC_HOST=0.0.0.0
      - GRPC_PORT=<grpc-port>
      - HTTP_PORT=<http-port>
      # otros *_SERVICE_HOST=... que correspondan
    depends_on:
      <svc>-db:
        condition: service_healthy
    restart: unless-stopped

  <svc>-db:
    image: postgres:15-alpine
    container_name: quetxal-<svc>-db
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: ${DB_PASSWORD}
      POSTGRES_DB: <svc>_db
    volumes:
      - <svc>_db_data:/var/lib/postgresql/data
      - ../../src/<svc>/ddl:/docker-entrypoint-initdb.d
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres"]
      interval: 5s
      timeout: 5s
      retries: 10
      start_period: 30s
    restart: unless-stopped
```

Y al final del archivo, agregar el volumen nombrado en `volumes:`:

```yaml
volumes:
  # ... los existentes ...
  <svc>_db_data:
```

**Si el servicio usa SMTP** (caso `notification-service`), agregar al bloque `environment:` del servicio (no del db):

```yaml
      - SMTP_HOST=smtp.gmail.com
      - SMTP_PORT=587
      - SMTP_SECURE=false
      - SMTP_USER=${SMTP_USER}
      - SMTP_PASSWORD=${SMTP_PASSWORD}
      - SMTP_FROM=${SMTP_USER}
```

### Variante 2: backend con cache Redis (caso `fx-service`)

```yaml
  <svc>:
    image: ${IMAGE_REPOSITORY}/<svc>:${IMAGE_TAG}
    container_name: quetxal-<svc>
    env_file: ../../src/<svc>/.env.example
    environment:
      - REDIS_HOST=<svc>-redis
      - REDIS_PORT=6379
      - REDIS_DB=0
      - GRPC_HOST=0.0.0.0
      - GRPC_PORT=<grpc-port>
      - HTTP_PORT=<http-port>
    depends_on:
      <svc>-redis:
        condition: service_healthy
    restart: unless-stopped

  <svc>-redis:
    image: redis:7-alpine
    container_name: quetxal-<svc>-redis
    volumes:
      - <svc>_redis_data:/data
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 5s
      retries: 5
    restart: unless-stopped
```

Y al final:

```yaml
volumes:
  # ...
  <svc>_redis_data:
```

> Nota: si tu servicio es **stateless puro** (no usa Postgres ni Redis), usa este snippet eliminando el bloque `<svc>-redis` y el `depends_on`. Mantén sólo el primer bloque sin el bloque de cache.

### Variante 3: frontend nginx (caso `client`)

```yaml
  <svc>:
    image: ${IMAGE_REPOSITORY}/<svc>:${IMAGE_TAG}
    container_name: quetxal-<svc>
    ports:
      - "<puerto-host>:<puerto-interno>"
    env_file: ../../src/<svc>/.env.example
    environment:
      # Si el nginx usa una variable de runtime (como API_GATEWAY_UPSTREAM), declárala aquí.
      - API_GATEWAY_UPSTREAM=http://api-gateway:3000
    depends_on:
      - api-gateway
    restart: unless-stopped
```

Convención: el único frontend público es `client` en el puerto `80`. Si agregas otro front, expón un puerto distinto y revisa que no choque con los ya usados (`80`, `3000`, `9000`, `9001`).

### Variante 4: gateway HTTP con storage (caso `api-gateway`)

```yaml
  <svc>:
    image: ${IMAGE_REPOSITORY}/<svc>:${IMAGE_TAG}
    container_name: quetxal-<svc>
    ports:
      - "<puerto-host>:<puerto-interno>"
    env_file: ../../src/<svc>/.env.example
    environment:
      # Hosts de los backends consumidos. Un *_HOST por cada servicio:
      - <OTRO_SVC>_HOST=<otro-svc>
      - <OTRO_SVC>_PORT=<grpc-port>
      - HTTP_PORT=<puerto-interno>
      - SESSION_COOKIE_NAME=qtv_session
      - SESSION_COOKIE_SECURE=false
      - SESSION_COOKIE_SAMESITE=Lax
      - STORAGE_ENDPOINT=http://minio:9000
      - STORAGE_REGION=us-east-1
      - STORAGE_ACCESS_KEY=minioadmin
      - STORAGE_SECRET_KEY=minioadmin
      - STORAGE_BUCKET=quetxal-media
      - STORAGE_PUBLIC_BASE_URL=http://localhost:9000/quetxal-media
      - STORAGE_FORCE_PATH_STYLE=true
    depends_on:
      - <backends-consumidos>
      - minio
    restart: unless-stopped
```

Convención: el gateway se expone en el host (`ports:`); los backends quedan en la red interna.

---

## Convenciones (resumen)

- `container_name`: `quetxal-<svc>` (prefijo `quetxal-` para todos los servicios del stack).
- Volumen nombrado de DB: `<svc>_db_data`. De Redis: `<svc>_redis_data`.
- Cache container dedicado: `<svc>-redis`. Si el servicio consume el Redis compartido, el `REDIS_HOST` es `redis` o `watch-party-redis` (los ya existentes).
- Puertos del host: **sólo** 80 (front), 3000 (api-gateway), 9000/9001 (minio). Los demás servicios se comunican por la red interna de compose.
- DDL: bind-mount directo desde `src/<svc>/ddl/` (no requiere copia; la única fuente de verdad es el repo).
- `STORAGE_*`: hardcoded al MinIO local. **No** tomar de secrets — el deploy-local no usa `STORAGE_*` de GitHub Secrets.
- `CORS_ALLOWED_ORIGINS`: si el nuevo servicio es un front que habla al api-gateway, déjalo en default (lo sirve nginx vía runtime env o el api-gateway responde `*`).
- Los `environment:` pisan lo declarado en `env_file`. Usa `environment:` para los hosts/ports/passwords, y deja que el `env_file` provea los defaults no sensibles (timeouts, FX_API_BASE_URL, etc).

---

## Checklist

1. Elegir la variante según el diagrama.
2. Pegar el snippet correspondiente en `deployment/local/docker-compose.yml` bajo `services:`.
3. Si el servicio tiene DB: agregar `<svc>_db_data:` al bloque `volumes:`. Si tiene Redis: agregar `<svc>_redis_data:`.
4. Si el servicio es consumido por `api-gateway` u otros: editar el bloque `environment:` de los consumidores para apuntar al nuevo host/puerto. Por ejemplo, si el nuevo se llama `payment-service` y expone gRPC en 50059, agregar al `api-gateway`:
   ```yaml
         - PAYMENT_SERVICE_HOST=payment-service
         - PAYMENT_SERVICE_PORT=50059
   ```
5. Validar sintaxis:
   ```bash
   cd <repo-root>
   IMAGE_REPOSITORY=docker.io/test IMAGE_TAG=abc \
     DB_PASSWORD=p JWT_SECRET=s SMTP_USER=u SMTP_PASSWORD=sp \
     docker compose -f deployment/local/docker-compose.yml config -q
   ```
   El comando debe terminar sin errores (sólo warnings de vars vacías son tolerables).
6. Verificar que la imagen `<svc>` se construye y pushea a DockerHub (push a una rama → ver el job `build-push` en GitHub Actions).
7. Merge a `develop` → el job `deploy-local` corre en el runner self-hosted, hace `docker compose pull && up -d` y health check.

---

## Rollback

- **Si sólo agregaste servicios nuevos sin tocar los existentes**: `git revert` del merge, push de la revert a `develop`. El runner redespliega sin el nuevo servicio.
- **Si modificaste bloques de servicios existentes** (por ejemplo, `api-gateway`): revertir el commit + en el runner forzar restart del servicio afectado:
  ```bash
  cd <repo-root>/deployment/local
  docker compose restart <svc-afectado>
  ```
- **Si el deploy falla por DB corrupta** (DDL nuevo con errores): bajar el stack y borrar el volumen nombrado:
  ```bash
  docker compose down
  docker volume rm deployment_<svc>_db_data
  ```
  Luego push a `develop` para que el runner vuelva a `up -d` desde cero.

---

## Patrones de ejemplo ya implementados (referencia)

- **Backend con DB + secretos JWT** (auth): `auth-service` + `auth-service-db` en este compose.
- **Backend con DB + SMTP** (notification): `notification-service` + `notification-service-db`.
- **Backend con Redis** (fx): `fx-service` + `redis` compartido.
- **Backend con cache dedicada** (watch-party): `watch-party-service` + `watch-party-redis`.
- **Frontend** (client): `client` con `API_GATEWAY_UPSTREAM` runtime.
- **Gateway con storage** (api-gateway): `api-gateway` con `STORAGE_*` apuntando a `minio`.
