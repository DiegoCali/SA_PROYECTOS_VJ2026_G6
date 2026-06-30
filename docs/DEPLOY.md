# Guía de Deploy

Quetxal TV usa dos ambientes de despliegue automatizados por GitHub Actions:

| Ambiente | Branch trigger | Destino | Workflow |
|---|---|---|---|
| **develop** (staging local) | `develop` | Runner self-hosted local (DockerHub) | `.github/workflows/ci.yml` |
| **release** (producción) | `release-*` | GKE (Google Kubernetes Engine) | `.github/workflows/cd-release.yml` |

---

## Arquitectura

```
develop (push)
    │
    ▼
CI Pipeline (.github/workflows/ci.yml)
    ├── Tests (node + python + go, con coverage)
    ├── Build & Push 11 imágenes → DockerHub
    └── Deploy al runner self-hosted
            ├── docker compose pull
            ├── docker compose up -d
            └── Health check (api-gateway :3000, client :80)

release-* (push)
    │
    ▼
CD Release (.github/workflows/cd-release.yml)
    ├── Build & Push 11 imágenes → GAR (Artifact Registry)
    └── Helm upgrade --atomic en GKE
            ├── Namespace: quetxal-tv-prod
            ├── 11 Deployments (8 backends + api-gateway + watch-party + watch-party-redis + client + redis)
            │   Las BDs NO están en K8s: viven en la db-vm externa (Terraform + Ansible).
            └── NGINX Ingress + cert-manager + HPA + PDB
```

### Servicios y puertos (develop / runner local)

| Capa | Servicios | Puerto host |
|---|---|---|
| Presentación | `client` | 80 |
| API | `api-gateway` | 3000 |
| Almacenamiento | `minio` (+ `minio-setup`) | 9000, 9001 |
| Negocio | auth, subscription, catalog, rating, fx, notification, history, watch-party | sólo red interna |
| Datos | 6× PostgreSQL | sólo red interna |
| Cache | 2× Redis (fx, watch-party) | sólo red interna |

---

## GitHub Secrets Requeridos

### develop — runner self-hosted (consumido por `ci.yml`)

| Secret | Descripción |
|---|---|
| `DOCKERHUB_USERNAME` | Usuario de DockerHub |
| `DOCKERHUB_TOKEN` | Access Token de DockerHub (no la password) |
| `DB_PASSWORD` | Password único para los 6 PostgreSQL del stack |
| `JWT_SECRET` | Secret para firma de JWT |
| `SMTP_USER` | Usuario SMTP (Gmail) |
| `SMTP_PASSWORD` | App password SMTP |

> **Faltan por crear**: `DOCKERHUB_USERNAME` y `DOCKERHUB_TOKEN`. Los otros seis (`DB_PASSWORD`, `JWT_SECRET`, `SMTP_USER`, `SMTP_PASSWORD`) ya están en el repo.

### release — Kubernetes GKE (consumido por `cd-release.yml`)

| Secret | Descripción |
|---|---|
| `GCP_PROJECT_ID` | ID del proyecto GCP |
| `GCP_CLUSTER` | Nombre del cluster GKE |
| `GCP_ZONE` | Zona del cluster |
| `GCP_WIF_PROVIDER` | URL del Workload Identity Provider (OIDC) |
| `GCP_SERVICE_ACCOUNT` | Email del Service Account para WIF |
| `STORAGE_ENDPOINT` | Endpoint del bucket (GCS) |
| `STORAGE_REGION` | Región del bucket |
| `STORAGE_ACCESS_KEY` | HMAC access key |
| `STORAGE_SECRET_KEY` | HMAC secret |
| `STORAGE_BUCKET` | Nombre del bucket |
| `STORAGE_PUBLIC_BASE_URL` | URL pública del bucket |
| `CERT_MANAGER_EMAIL` | Email para cert-manager (Let's Encrypt) |
| `DB_PASSWORD` | Reusado |
| `JWT_SECRET` | Reusado |
| `SMTP_USER` | Reusado |
| `SMTP_PASSWORD` | Reusado |
| `DB_VM_HOST` | IP de la db-vm (output de Terraform) |
| `DB_VM_SSH_KEY` | Llave SSH de la db-vm (output TF, sensitive) |
| `INGRESS_STATIC_IP` | IP estática del ingress (output TF) |

Los 6 secrets `STORAGE_*` se generan con `gcloud` (ver [docs/SECRETS.md](./SECRETS.md)). Los demás vienen de `terraform output` (Grupo 1) o son fijos del equipo.

> **Nota:** el bucket de backups (`quetxal-db-backups`) y su secret `BACKUP_BUCKET` ya no se usan: el job de backup fue removido del workflow en Iteración 5 del refactor `refactor/k8s-external-db`. El bucket sigue existiendo en GCP (creado por Terraform, en `infra/terraform/storage/backups.tf`) para backups manuales.

---

## Setup del runner self-hosted (develop)

Una sola vez, en la máquina que correrá el stack de staging.

### 1. Instalar Docker

```bash
sudo apt update && sudo apt install -y ca-certificates curl gnupg
sudo install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
sudo chmod a+r /etc/apt/keyrings/docker.gpg
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
sudo apt update
sudo apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo usermod -aG docker $USER
newgrp docker
docker --version
docker compose version
```

### 2. Registrar el runner en GitHub

1. Repo → Settings → Actions → Runners → **New self-hosted runner**
2. OS: Linux, Arquitectura: x64
3. Ejecutar los comandos que muestra GitHub. Label sugerido: `self-hosted` (el workflow usa `runs-on: self-hosted`).
4. Recomendado: correr el runner como servicio systemd con `./svc.sh install && ./svc.sh start`.

Verificar:

```bash
sudo ./svc.sh status
# En GitHub: el runner aparece Idle con label "self-hosted"
```

### 3. Login a DockerHub en el runner

```bash
docker login -u <DOCKERHUB_USERNAME>
# pega el Access Token cuando pida password
```

Esto persiste en `~/.docker/config.json`. El runner lo usa para `docker compose pull`.

### 4. Crear los secrets faltantes

En GitHub → Settings → Secrets and variables → Actions → **New repository secret**:

- `DOCKERHUB_USERNAME` = tu usuario de DockerHub
- `DOCKERHUB_TOKEN` = Access Token (DockerHub → Account Settings → Security → New Access Token; scope: Read & Write)

Los otros seis (`DB_PASSWORD`, `JWT_SECRET`, `SMTP_USER`, `SMTP_PASSWORD`) ya están.

---

## Flujo de deploy a develop

1. Push (o merge) a la rama `develop`.
2. CI corre:
   - `test-node`, `test-python`, `test-go` en paralelo.
   - `build-push` construye 11 imágenes con tag `<github.sha>` y `develop`; las sube a DockerHub.
   - `deploy-local` corre **en el runner self-hosted**:
     - Escribe `deployment/local/.env` con `IMAGE_REPOSITORY`, `IMAGE_TAG`, `DB_PASSWORD`, `JWT_SECRET`, `SMTP_USER`, `SMTP_PASSWORD`.
     - `docker compose pull` baja las 11 imágenes nuevas.
     - `docker compose up -d` reinicia el stack.
     - Espera 30s y corre `docker compose ps`.
     - Hace health check a `http://localhost:3000/health` (api-gateway) y `http://localhost:80` (client).
     - Si falla, dump de `docker compose logs --tail=200`.

3. El runner queda con el stack corriendo. `http://<ip-del-runner>:80` y `:3000` quedan expuestos al host.

---

## Operaciones en el runner

```bash
cd deployment/local

# Ver estado
docker compose ps

# Logs en vivo
docker compose logs -f api-gateway
docker compose logs -f auth-service

# Reiniciar un servicio
docker compose restart notification-service

# Re-aplicar el stack (re-pull + recreate)
docker compose pull && docker compose up -d

# Bajar todo (conserva volúmenes)
docker compose down

# Bajar todo y borrar volúmenes (DESTRUCTIVO)
docker compose down -v
```

---

## Estructura del repo (relevante para deploy)

```
deployment/
  local/
    docker-compose.yml        # stack único, pull-only (sin build)
  kubernetes/                 # manifests + Helm para GKE (release)
docs/
  DEPLOY.md                   # este archivo
.github/workflows/
  ci.yml                      # develop → runner local
  cd-release.yml              # release-* → GKE
src/
  <service>/
    Dockerfile
    .env.example              # defaults, pisados por environment en el compose
    ddl/init.sql              # bind-mount a los PostgreSQL del compose
```

### Política de env en el compose local

- `env_file: ../../src/<service>/.env.example` provee los defaults (DBs, puertos, etc.).
- El bloque `environment:` del compose pisa los campos sensibles y de interconexión (hosts, `DB_PASSWORD`, `JWT_SECRET`, `SMTP_USER`, `SMTP_PASSWORD`).
- El workflow escribe el `.env` final con las 6 variables de runtime (`IMAGE_REPOSITORY`, `IMAGE_TAG`, `DB_PASSWORD`, `JWT_SECRET`, `SMTP_USER`, `SMTP_PASSWORD`).
- `STORAGE_*` queda hardcoded apuntando al MinIO local del stack; en release se inyectan desde secrets en el values de Helm.

> **Importante:** en `develop` las 6 bases de datos PostgreSQL viven dentro del compose local (bind-mount del DDL de cada servicio). En `release` las BDs están en una **db-vm externa** provisionada con Terraform (`infra/terraform/compute/`) y configurada con Ansible (`infra/ansible/`). El chart de k8s no despliega Postgres; los pods de GKE apuntan a la db-vm a través de la variable `global.dbVmHost` (configurada con el secret `DB_VM_HOST` en GitHub).

---

## Troubleshooting

### El job `deploy-local` queda en cola

El runner self-hosted está ocupado, offline, o no registrado con el label `self-hosted`. Verificar:

```bash
sudo ./svc.sh status
docker ps
```

### `docker compose pull` falla con 401/403

El `docker login` en el runner expiró o el token se rotó. Repetir el paso 3 del setup.

### Las imágenes en DockerHub no aparecen

Confirmar que el secret `DOCKERHUB_USERNAME` coincide exactamente con el owner del repo público en DockerHub. Tags creados: `<sha>` y `develop`.

### Health check falla

```bash
cd deployment/local
docker compose ps
docker compose logs api-gateway
docker compose logs <servicio-que-falla>
```

Si una DB no quedó `healthy`, el DDL no se aplicó. Confirmar que `./src/<service>/ddl/init.sql` existe y que el volumen nombrado no quedó con datos corruptos de un intento previo (`docker compose down -v` y reintentar).

> En **release** el DDL lo aplica **Ansible** (`playbooks/db-secure.yml`, rol `db_init`) sobre la db-vm externa. Para verificarlo: `playbooks/ddl-verify.yml` (en este repo). Si las tablas esperadas no están, el release falla en el primer arranque del pod.

### Revertir a un commit anterior

Push con revert a `develop` (CI reconstruye y redespliega), o forzar el `.env` con un `IMAGE_TAG` viejo y `docker compose up -d` en el runner.
