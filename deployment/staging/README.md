# Staging Deployment - 3 VMs

## Arquitectura

```
Internet -> [VM1 Presentacion] -> Red privada -> [VM2 Negocio] -> Red privada -> [VM3 Datos]
             IP publica                          gRPC expuesto                   Solo TCP
```

| Capa | VM | Servicios | Puertos |
|---|---|---|---|
| Presentacion | VM1 | client, api-gateway | 80, 3000 |
| Negocio | VM2 | auth, subscription, catalog, rating, fx, notification, history, redis | 50051-50057, 3001-3007, 6379 |
| Datos | VM3 | 6x PostgreSQL | 5432-5437 |

## Estructura

```
staging/
  vm1-presentation/
    docker-compose.yml        # client + api-gateway
  vm2-business/
    docker-compose.yml        # microservicios + redis
  vm3-data/
    docker-compose.yml        # 6 PostgreSQL instances
    ddl/
      auth-service/init.sql
      subscription-service/init.sql
      catalog-service/init.sql
      rating-service/init.sql
      history-service/init.sql
      notification-service/init.sql
```

## CI/CD

El deploy se ejecuta automaticamente cuando se hace push a `develop`:

```
push to develop -> CI (tests) -> Build & Push (Artifact Registry) -> Deploy Staging (VM3 -> VM2 -> VM1)
```

Workflow: `.github/workflows/ci.yml` (job `deploy-staging`)

### Orden de deploy

1. **VM3 (Datos)**: Pull de imagenes + DDL init + restart
2. **VM2 (Negocio)**: Pull + restart
3. **VM1 (Presentacion)**: Pull + restart
4. **Health check**: Verifica API Gateway y Frontend

## Secrets requeridos en GitHub

| Secret | Descripcion |
|---|---|
| `GCP_PROJECT_ID` | ID del proyecto GCP |
| `GCP_WIF_PROVIDER` | Provider WIF para autenticacion GCP |
| `GCP_SERVICE_ACCOUNT` | Service account GCP |
| `SSH_KEY_HOSTS` | Clave privada SSH para las VMs |
| `VM_USERNAME` | Usuario SSH (default: ubuntu) |
| `VM1_HOST` | IP publica de VM1 |
| `VM2_HOST` | IP publica de VM2 |
| `VM3_HOST` | IP publica de VM3 |
| `VM2_PRIVATE_IP` | IP privada de VM2 (red VPC) |
| `VM3_PRIVATE_IP` | IP privada de VM3 (red VPC) |
| `DB_PASSWORD` | Password PostgreSQL |
| `JWT_SECRET` | Secret para JWT tokens |
| `SMTP_USER` | Email SMTP para notificaciones |
| `SMTP_PASSWORD` | Password SMTP (app password) |

## Variables de repositorio (opcionales)

| Variable | Default | Descripcion |
|---|---|---|
| `IMAGE_REPOSITORY` | us-central1-docker.pkg.dev/PROJECT/quetxal | Registry de imagenes |
| `VITE_API_GATEWAY_URL` | http://localhost:3000 | URL del API Gateway (build time para client) |
| `CORS_ALLOWED_ORIGINS` | * | Origenes permitidos para CORS |

## Variables en .env de cada VM

### VM3 (Data)

```
DB_USER=postgres
DB_PASSWORD=<secret>
```

### VM2 (Business)

```
IMAGE_REPOSITORY=us-central1-docker.pkg.dev/PROJECT/quetxal
IMAGE_TAG=develop-<sha>
VM2_PRIVATE_IP=<ip>
VM3_PRIVATE_IP=<ip>
DB_PASSWORD=<secret>
JWT_SECRET=<secret>
SMTP_USER=<email>
SMTP_PASSWORD=<secret>
```

### VM1 (Presentation)

```
IMAGE_REPOSITORY=us-central1-docker.pkg.dev/PROJECT/quetxal
IMAGE_TAG=develop-<sha>
VM2_PRIVATE_IP=<ip>
CORS_ALLOWED_ORIGINS=*
```

## Directorio en las VMs

```
~/quetxal/
  data/          # VM3
    docker-compose.yml
    .env
    ddl/
      auth-service/init.sql
      ...
  business/      # VM2
    docker-compose.yml
    .env
  presentation/  # VM1
    docker-compose.yml
    .env
```

## Comandos utiles

```bash
# Ver estado de servicios
docker compose ps

# Ver logs
docker compose logs -f <service-name>

# Reiniciar un servicio
docker compose restart <service-name>

# Actualizar imagenes
docker compose pull && docker compose up -d

# Detener todo
docker compose down
```
