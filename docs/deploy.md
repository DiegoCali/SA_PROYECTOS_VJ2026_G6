# Quetxal TV - CI/CD & Deployment Guide

## Arquitectura CI/CD

```
Push a rama
    │
    ├── develop ──────────────────────────────────────────┐
    │       │                                             │
    │   CI Pipeline                                       │
    │   ├── Tests unitarios (75% coverage)                │
    │   ├── Build Docker images                           │
    │   ├── Push a Docker Hub (tag: develop-sha7)         │
    │   └── Deploy Staging (solo push a develop)          │
    │       ├── SSH → VM3 (Data: PostgreSQL + DDL)        │
    │       ├── SSH → VM2 (Business: microservicios)      │
    │       └── SSH → VM1 (Presentation: client+gateway)  │
    │                                                     │
    ├── release / tags v* ────────────────────────────┐   │
    │       │                                         │   │
    │   CD Release                                    │   │
    │   ├── Auth GCP via WIF (OIDC, sin JSON keys)    │   │
    │   ├── Backup DBs (si existen pods PostgreSQL)   │   │
    │   ├── Build + Push (tag: vX.Y.Z semver)         │   │
    │   ├── Helm upgrade --atomic (rollback auto)     │   │
    │   └── Namespace: quetxal-tv-prod                │   │
    │       │                                         │   │
    │   GKE Cluster: sa-proyectos (us-central1-a)     │   │
    │   ├── NGINX Ingress Controller                  │   │
    │   ├── 9 Deployments (microservicios + client)   │   │
    │   ├── 6 PostgreSQL StatefulSets                 │   │
    │   ├── HPA + PDB por servicio                    │   │
    │   └── Ingress: / → client, /api → api-gateway   │   │
    │                                                 │   │
    └── feature/* ──── CI only (tests + build)        │   │
                                                        │   │
```

---

## GitHub Secrets Requeridos

### Docker Hub
| Secret | Descripcion |
|---|---|
| `DOCKERHUB_USER` | Usuario Docker Hub |
| `DOCKERHUB_TOKEN` | Access token Docker Hub |

### GCP (WIF - Workload Identity Federation)
| Secret | Descripcion |
|---|---|
| `GCP_PROJECT_ID` | ID proyecto GCP |
| `GCP_CLUSTER` | Nombre cluster GKE (`sa-proyectos`) |
| `GCP_ZONE` | Zona del cluster (`us-central1-a`) |
| `GCP_WIF_PROVIDER` | URL del Workload Identity Provider (OIDC) |
| `GCP_SERVICE_ACCOUNT` | Email del Service Account para WIF |

### VMs (develop - GCE)
| Secret | Descripcion |
|---|---|
| `VM1_HOST` | IP publica VM1 (Presentation) |
| `VM2_HOST` | IP privada VM2 (Business) |
| `VM3_HOST` | IP privada VM3 (Data) |
| `VM2_PRIVATE_IP` | IP privada VM2 (para compose) |
| `VM3_PRIVATE_IP` | IP privada VM3 (para compose) |
| `SSH_KEY_HOSTS` | SSH private key para acceder a VMs |
| `VM_USERNAME` | Usuario SSH (default: ubuntu) |

### Aplicacion
| Secret | Descripcion |
|---|---|
| `DB_PASSWORD` | Password PostgreSQL |
| `JWT_SECRET` | Secret para firma JWT |
| `SMTP_USER` | Usuario SMTP (Gmail) |
| `SMTP_PASSWORD` | App password SMTP |

### GitHub Variables (Settings > Variables)
| Variable | Descripcion | Default |
|---|---|---|
| `DOCKERHUB_USER` | Usuario Docker Hub | `diego213` |
| `VITE_API_GATEWAY_URL` | URL del API Gateway para frontend | `http://localhost:3000` |
| `CORS_ALLOWED_ORIGINS` | Origenes CORS permitidos | `*` |

---

## Flujo CI/CD Detallado

### CI Pipeline (`ci.yml`)

**Triggers:** Push a `develop`, `feature/**`, `release/**` y PRs a `develop`/`release`.

**Jobs:**
1. **test-node** (matrix): api-gateway, catalog-service, fx-service, notification-service, subscription-service
2. **test-python**: rating-service (pytest + coverage)
3. **test-go**: history-service (go test -cover)
4. **build-push** (requiere todos los tests): Build + push 9 imagenes a Docker Hub
5. **deploy-staging** (requiere build-push, solo push a develop): Deploy a 3 VMs

**Versionamiento de imagenes:**
| Rama | Tag |
|---|---|
| develop | `develop-<sha7>` |
| feature/xyz | `feature-xyz-<sha7>` |
| release | `release-<sha7>` |
| tag v* | `vX.Y.Z` (solo en CD Release) |

**PROHIBIDO:** `latest` en CI (solo CD release genera `latest`).

### Deploy Staging (job en `ci.yml`)

**Condicion:** Solo se ejecuta cuando `github.event_name == 'push' && github.ref == 'refs/heads/develop'`.

**Secuencia de deploy (steps dentro del job):**
1. **VM3 (Data):** Create .env + Upload compose + Upload DDL scripts + Pull & restart
2. **VM2 (Business):** Create .env + Upload compose + Docker login + Pull & restart
3. **VM1 (Presentation):** Create .env + Upload compose + Docker login + Pull & restart
4. **Health check:** Verifica API Gateway y Frontend en VM1

**Mecanismo:**
- SSH via `appleboy/ssh-action`
- SCP de docker-compose y DDL files desde `deployment/staging/`
- Generacion de `.env` con `printf` y secrets
- `docker compose pull && docker compose up -d`

### CD Release (`cd-release.yml`)

**Trigger:** Push a `release` o tags `v*`.

**Jobs secuenciales:**
1. **version:** Lee VERSION file o git tag. Auto-incrementa patch si es push a release sin tag.
2. **backup:** Si existen pods PostgreSQL en GKE, ejecuta `pg_dump` de cada DB.
3. **build-push:** Matrix build de 9 imagenes con tag `vX.Y.Z`.
4. **deploy-gke:** Helm upgrade con `--atomic --wait`.

---

## Kubernetes (GKE)

### Namespace
Todo corre en `quetxal-tv-prod`.

### Estructura Helm
```
deploy/kubernetes/
├── Chart.yaml          # Umbrella chart
├── values.yaml         # Values base (todos los servicios)
└── charts/
    ├── api-gateway/
    ├── auth-service/
    ├── catalog-service/
    ├── subscription-service/
    ├── fx-service/
    ├── history-service/
    ├── notification-service/
    ├── rating-service/
    ├── client/
    ├── nginx-ingress/
    └── postgresql/
```

Cada subchart incluye:
- `deployment.yaml` - RollingUpdate, probes, resources, secrets
- `service.yaml` - ClusterIP
- `configmap.yaml` - Config no sensible
- `hpa.yaml` - Autoscaling CPU
- `pdb.yaml` - Pod Disruption Budget

### Ingress (NGINX)
```yaml
/api/*  →  api-gateway:3000
/*      →  client:80
```

NGINX Ingress Controller expuesto como LoadBalancer. Unico punto de entrada externo.

### Probes

| Servicio | Readiness | Liveness |
|---|---|---|
| api-gateway | HTTP GET :3000/health | HTTP GET :3000/health |
| auth-service | HTTP GET :3000/health | HTTP GET :3000/health |
| catalog-service | HTTP GET :3003/health | HTTP GET :3003/health |
| subscription-service | HTTP GET :3002/health | HTTP GET :3002/health |
| fx-service | HTTP GET :3001/health | HTTP GET :3001/health |
| history-service | HTTP GET :3007/health | HTTP GET :3007/health |
| notification-service | HTTP GET :3004/health | HTTP GET :3004/health |
| rating-service | HTTP GET :3005/health | HTTP GET :3005/health |
| client | HTTP GET :80/ | HTTP GET :80/ |

### Resources (por pod)

| Servicio | CPU Request | CPU Limit | Mem Request | Mem Limit |
|---|---|---|---|---|
| Backend services | 100m | 500m | 128Mi | 512Mi |
| client | 50m | 200m | 64Mi | 256Mi |
| PostgreSQL | 100m | 500m | 256Mi | 512Mi |

### RollingUpdate
```yaml
strategy:
  type: RollingUpdate
  rollingUpdate:
    maxSurge: 1
    maxUnavailable: 0
```

### Rollback Automatico
- `helm upgrade --atomic`: Si falla, rollback automatico
- CrashLoopBackOff → Kubernetes reinicia pod
- Readiness failure → Pod no recibe trafico
- `scripts/rollback-gke.sh`: Rollback manual si necesario

---

## ConfigMaps vs Secrets

### ConfigMaps (config no sensible)
- Hosts y puertos de servicios
- URLs de APIs externas (FX_API_BASE_URL)
- Timeouts, TTLs, tamanos de cache
- Config de session cookies (nombre, samesite)
- CORS origins
- NODE_ENV, ENV

### Secrets (datos sensibles)
- `DB_PASSWORD` → inyectado como env var en cada servicio
- `JWT_SECRET` → auth-service
- `SMTP_USER`, `SMTP_PASSWORD` → notification-service
- `DATABASE_URL` (con password) → history-service

**Nunca** hardcodear en YAML. Todo viene de `.Values.global.secrets` o Kubernetes Secrets.

---

## Base de Datos en GKE

6 PostgreSQL StatefulSets (uno por servicio), cada uno con:
- PVC de 5Gi
- Puerto unico (5432-5437)
- Health check: `pg_isready`
- Password desde Secret

| DB | Puerto | Database |
|---|---|---|
| auth-service-db | 5432 | auth_service_db |
| subscription-service-db | 5433 | subscription_service_db |
| catalog-service-db | 5434 | catalog_service_db |
| rating-service-db | 5435 | rating_service_db |
| history-service-db | 5436 | history_service_db |
| notification-service-db | 5437 | notification_service_db |

---

## Backup de Bases de Datos

El CD Release ejecuta backup como primer paso si detecta pods PostgreSQL en el cluster:
```bash
kubectl exec -n quetxal-tv-prod <db-pod> -- pg_dump -U postgres <dbname>
```

DBs respaldadas: auth, subscription, catalog, rating, history, notification.
Redis excluido (cache en memoria).

---

## Despliegue GCE (VMs develop)

### Distribucion
| VM | Rol | Servicios |
|---|---|---|
| VM1 | Presentation | client:80, api-gateway:3000 |
| VM2 | Business | auth, subscription, catalog, rating, fx, history, notification, redis |
| VM3 | Data | 6x PostgreSQL (5432-5437) |

### Archivos de staging
```
deploy/staging/
├── vm1-presentation/docker-compose.yml
├── vm2-business/docker-compose.yml
└── vm3-data/docker-compose.yml
```

Todos usan `${IMAGE_TAG}` para versionamiento dinamico.

---

## Estrategia de Branching

| Rama | Deploy | Tag |
|---|---|---|
| `feature/*` | CI solo (tests) | `feature-name-sha7` |
| `develop` | CI + CD → GCE VMs | `develop-sha7` |
| `release` | CI + CD → GKE | `vX.Y.Z` (semver) |

Commits directos a `main`/`develop` prohibidos. Solo via PR.

---

## Autenticacion GCP (WIF)

**NO** se usan JSON keys ni service account keys.

Flujo:
1. GitHub Actions obtiene OIDC token de GitHub
2. `google-github-actions/auth@v2` intercambia token por credenciales GCP
3. `google-github-actions/get-gke-credentials@v2` configura kubectl
4. Helm/kubectl operan con permisos del Service Account via WIF

---

## Rollback Manual

```bash
# Via Helm
helm rollback quetxal -n quetxal-tv-prod

# Via kubectl (por servicio)
kubectl rollout undo deployment/api-gateway -n quetxal-tv-prod

# Script automatizado
./scripts/rollback-gke.sh --namespace quetxal-tv-prod
```

---

## Estructura de Repositorio

```
/
├── .github/workflows/
│   ├── ci.yml              # CI: tests + build + push
│   ├── cd-develop.yml      # CD: deploy a VMs
│   └── cd-release.yml      # CD: deploy a GKE
├── deploy/
│   ├── kubernetes/         # Helm umbrella chart (GKE)
│   └── staging/            # Docker Compose files (GCE VMs)
├── docs/
│   └── DEPLOY.md           # Este documento
├── scripts/
│   ├── build-and-push.sh   # Build manual con tagging automatico
│   ├── rollback-gke.sh     # Rollback manual GKE
│   └── run-unit-tests.sh   # Tests locales
├── src/                    # Microservicios
│   ├── api-gateway/
│   ├── auth-service/
│   ├── catalog-service/
│   ├── subscription-service/
│   ├── fx-service/
│   ├── history-service/
│   ├── notification-service/
│   ├── rating-service/
│   ├── client/
│   └── protobufs/
├── VERSION                 # Version semver actual
├── docker-compose.local.yml
└── deployment/
    ├── staging/            # Deploy VMs (develop)
    │   ├── vm1-presentation/docker-compose.yml
    │   ├── vm2-business/docker-compose.yml
    │   ├── vm3-data/
    │   │   ├── docker-compose.yml
    │   │   └── ddl/        # DDL scripts por servicio
    │   └── README.md
    └── kubernetes/         # Deploy GKE (release)
```
