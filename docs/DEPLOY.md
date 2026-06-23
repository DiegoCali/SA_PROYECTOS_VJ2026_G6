# Deploy en 3 VMs - Guía Completa

## Arquitectura

```
Internet → [VM1 Presentación] → Red privada → [VM2 Negocio] → Red privada → [VM3 Datos]
            IP pública                        gRPC expuesto                   Solo TCP
```

### Pipeline CI/CD

```
Push a rama
    │
    ├── develop ──────────────────────────────────────────┐
    │       │                                             │
    │   CI Pipeline                                       │
    │   ├── Tests unitarios (75% coverage)                │
    │   ├── Build Docker images                           │
    │   ├── Push a Artifact Registry (tag: develop-sha7)  │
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
```

### Distribución de servicios

| Capa | VM | Servicios | Puertos expuestos |
|---|---|---|---|
| Presentación | VM1 | client, api-gateway | 80, 3000 |
| Negocio | VM2 | auth, subscription, catalog, rating, fx, notification, history, redis | 50051-50057, 3001, 3002, 3004, 6379 |
| Datos | VM3 | 6× PostgreSQL | 5432-5437 |

---

## GitHub Secrets Requeridos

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
| `IMAGE_REPOSITORY` | Registry de imagenes GAR | `us-central1-docker.pkg.dev/PROJECT/quetxal` |
| `VITE_API_GATEWAY_URL` | URL del API Gateway para frontend | `http://localhost:3000` |
| `CORS_ALLOWED_ORIGINS` | Origenes CORS permitidos | `*` |

---

## 1. Requisitos previos

- [gcloud CLI](https://cloud.google.com/sdk/docs/install) instalado y autenticado
- Proyecto de GCP con billing habilitado
- Artifact Registry habilitado

```bash
gcloud auth login
gcloud config set project TU_PROYECTO_ID
gcloud config set compute/region us-central1
gcloud config set compute/zone us-central1-a
gcloud auth configure-docker us-central1-docker.pkg.dev
```

---

## 2. Crear infraestructura en GCP

### 2.1 Red y firewall

```bash
# Crear VPC dedicada
gcloud compute networks create quetxal-vpc --subnet-mode=custom

# Crear subred privada
gcloud compute networks subnets create quetxal-subnet \
  --network=quetxal-vpc \
  --region=us-central1 \
  --range=10.0.0.0/24

# Firewall: permitir tráfico interno entre VMs (todos los puertos en la subred)
gcloud compute firewall-rules create quetxal-internal \
  --network=quetxal-vpc \
  --allow=tcp:0-65535,udp:0-65535 \
  --source-ranges=10.0.0.0/24

# Firewall: acceso SSH desde cualquier IP (gcloud usa claves SSH, no password)
gcloud compute firewall-rules create quetxal-ssh \
  --network=quetxal-vpc \
  --allow=tcp:22 \
  --source-ranges=0.0.0.0/0
```

### 2.2 Crear las 3 VMs

```bash
# VM1 - Presentación (con IP pública)
gcloud compute instances create vm1-presentation \
  --network=quetxal-vpc \
  --subnet=quetxal-subnet \
  --zone=us-central1-a \
  --machine-type=e2-medium \
  --boot-disk-size=20GB \
  --boot-disk-type=pd-standard \
  --image-family=ubuntu-2204-lts \
  --image-project=ubuntu-os-cloud \
  --tags=http-server

# VM2 - Negocio (solo IP privada)
gcloud compute instances create vm2-business \
  --network=quetxal-vpc \
  --subnet=quetxal-subnet \
  --zone=us-central1-a \
  --machine-type=e2-medium \
  --boot-disk-size=20GB \
  --boot-disk-type=pd-standard \
  --image-family=ubuntu-2204-lts \
  --image-project=ubuntu-os-cloud \
  --no-address

# VM3 - Datos (solo IP privada)
gcloud compute instances create vm3-data \
  --network=quetxal-vpc \
  --subnet=quetxal-subnet \
  --zone=us-central1-a \
  --machine-type=e2-medium \
  --boot-disk-size=30GB \
  --boot-disk-type=pd-ssd \
  --image-family=ubuntu-2204-lts \
  --image-project=ubuntu-os-cloud \
  --no-address
```

### 2.3 Obtener IPs privadas

```bash
VM2_IP=$(gcloud compute instances describe vm2-business \
  --zone=us-central1-a \
  --format='get(networkInterfaces[0].networkIP)')

VM3_IP=$(gcloud compute instances describe vm3-data \
  --zone=us-central1-a \
  --format='get(networkInterfaces[0].networkIP)')

echo "VM2 Private IP: $VM2_IP"
echo "VM3 Private IP: $VM3_IP"
```

### 2.4 Firewall: HTTP/HTTPS externo para VM1

```bash
gcloud compute firewall-rules create quetxal-http \
  --network=quetxal-vpc \
  --allow=tcp:80,tcp:3000 \
  --target-tags=http-server \
  --source-ranges=0.0.0.0/0
```

### Jobs de CI/CD

1. **test-node** (matrix): api-gateway, catalog-service, fx-service, notification-service, subscription-service
2. **test-python**: rating-service (pytest + coverage)
3. **test-go**: history-service (go test -cover)
4. **build-push** (requiere todos los tests): Build + push 9 imagenes a Artifact Registry
5. **deploy-staging** (requiere build-push, solo push a develop): Deploy a 3 VMs

### Secuencia de deploy (steps dentro del job)

1. **VM3 (Data):** Create .env + Upload compose + Upload DDL scripts + Pull & restart
2. **VM2 (Business):** Create .env + Upload compose + Pull & restart
3. **VM1 (Presentation):** Create .env + Upload compose + Pull & restart
4. **Health check:** Verifica API Gateway y Frontend en VM1

---

## 3. Construir y subir imágenes a Artifact Registry

```bash
chmod +x scripts/build-and-push.sh
./scripts/build-and-push.sh --project-id TU_PROYECTO_ID --tag latest --api-url http://IP_PUBLICA_VM1:3000
```

> `--api-url` es la URL pública del API Gateway (IP de VM1 o dominio). Si no se pasa, el client se construye apuntando a `localhost:3000`.

Esto subirá las 9 imágenes a `us-central1-docker.pkg.dev/TU_PROYECTO_ID/quetxal/`:
- `client:latest`
- `api-gateway:latest`
- `auth-service:latest`
- `subscription-service:latest`
- `catalog-service:latest`
- `rating-service:latest`
- `fx-service:latest`
- `history-service:latest`
- `notification-service:latest`

---

## 4. Configurar variables de entorno

### 4.1 VM1 - Presentación

```bash
# Desde deployment/staging/vm1-presentation/
cp .env.example .env  # o crear manualmente
```

Variables necesarias:

```bash
IMAGE_REPOSITORY=us-central1-docker.pkg.dev/TU_PROYECTO_ID/quetxal
IMAGE_TAG=latest
VM2_PRIVATE_IP=<IP de VM2 del paso 2.3>
CORS_ALLOWED_ORIGINS=https://tudominio.com   # o * para probar
```

### 4.2 VM2 - Negocio

```bash
# Desde deployment/staging/vm2-business/
cp .env.example .env  # o crear manualmente
```

Variables necesarias:

```bash
IMAGE_REPOSITORY=us-central1-docker.pkg.dev/TU_PROYECTO_ID/quetxal
IMAGE_TAG=latest
VM2_PRIVATE_IP=<IP de VM2>
VM3_PRIVATE_IP=<IP de VM3>
DB_PASSWORD=<password_seguro>
JWT_SECRET=<generar_un_secret_seguro>
SMTP_USER=correo@gmail.com
SMTP_PASSWORD=<gmail_app_password>
```

### 4.3 VM3 - Datos

```bash
# Desde deployment/staging/vm3-data/
cp .env.example .env  # o crear manualmente
```

Variables necesarias:

```bash
DB_USER=postgres
DB_PASSWORD=<el_mismo_password_que_en_VM2>
```

---

## 5. Instalar Docker en las VMs

### Conectar a cada VM

```bash
gcloud compute ssh vm1-presentation --zone=us-central1-a
gcloud compute ssh vm2-business --zone=us-central1-a --internal-ip
gcloud compute ssh vm3-data --zone=us-central1-a --internal-ip
```

### En cada VM ejecutar:

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y ca-certificates curl gnupg
sudo install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
sudo chmod a+r /etc/apt/keyrings/docker.gpg
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
sudo apt update
sudo apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo usermod -aG docker $USER
newgrp docker
```

---

## 6. Transferir archivos a las VMs

### 6.1 Crear estructura de deploy

```bash
mkdir -p deploy/presentation deploy/business deploy/data
```

### 6.2 VM1 - Presentación

```bash
cp deployment/staging/vm1-presentation/docker-compose.yml deploy/presentation/docker-compose.yml
cp deploy/presentation/.env   # crear con las variables del paso 4.1

gcloud compute scp --recurse deploy/presentation/ vm1-presentation:~/quetxal/ \
  --zone=us-central1-a
```

### 6.3 VM2 - Negocio

```bash
cp deployment/staging/vm2-business/docker-compose.yml deploy/business/docker-compose.yml
cp deploy/business/.env       # crear con las variables del paso 4.2

gcloud compute scp --recurse deploy/business/ vm2-business:~/quetxal/ \
  --zone=us-central1-a --internal-ip
```

### 6.4 VM3 - Datos

```bash
cp deployment/staging/vm3-data/docker-compose.yml deploy/data/docker-compose.yml
cp deployment/staging/vm3-data/ddl/ deploy/data/ddl/  # DDL scripts para inicialización de BDs
cp deploy/data/.env           # crear con las variables del paso 4.3

gcloud compute scp --recurse deploy/data/ vm3-data:~/quetxal/ \
  --zone=us-central1-a --internal-ip
```

---

## 7. Desplegar servicios

### Orden: VM3 (Datos) → VM2 (Negocio) → VM1 (Presentación)

### 7.1 VM3 - Datos

```bash
gcloud compute ssh vm3-data --zone=us-central1-a --internal-ip -- \
  "cd ~/quetxal && docker compose --env-file .env up -d"

# Verificar
gcloud compute ssh vm3-data --zone=us-central1-a --internal-ip -- \
  "docker compose ps"
```

### 7.2 VM2 - Negocio

```bash
gcloud compute ssh vm2-business --zone=us-central1-a --internal-ip -- \
  "cd ~/quetxal && docker compose --env-file .env up -d"

# Verificar
gcloud compute ssh vm2-business --zone=us-central1-a --internal-ip -- \
  "docker compose ps"
```

### 7.3 VM1 - Presentación

```bash
gcloud compute ssh vm1-presentation --zone=us-central1-a -- \
  "cd ~/quetxal && docker compose --env-file .env up -d"

# Verificar
gcloud compute ssh vm1-presentation --zone=us-central1-a -- \
  "docker compose ps"
```

---

## 8. Verificar despliegue

### 8.1 Obtener IP pública de VM1

```bash
VM1_IP=$(gcloud compute instances describe vm1-presentation \
  --zone=us-central1-a \
  --format='get(networkInterfaces[0].accessConfigs[0].natIP)')

echo "Frontend: http://${VM1_IP}:80"
echo "API Gateway: http://${VM1_IP}:3000"
```

### 8.2 Health checks

```bash
# Frontend
curl -I http://${VM1_IP}:80

# API Gateway
curl http://${VM1_IP}:3000/health
```

### 8.3 Logs

```bash
# Ver logs de cualquier servicio en cualquier VM
gcloud compute ssh vm1-presentation --zone=us-central1-a -- \
  "cd ~/quetxal && docker compose logs -f api-gateway"

gcloud compute ssh vm2-business --zone=us-central1-a --internal-ip -- \
  "cd ~/quetxal && docker compose logs -f auth-service"
```

---

## 9. Actualizar servicios

Cuando haya nuevas versiones:

```bash
# 1. Rebuild y push
./scripts/build-and-push.sh --project-id TU_PROYECTO_ID --tag v1.1.0 --api-url http://IP_PUBLICA_VM1:3000

# 2. En cada VM, pull y restart (en orden: VM3 → VM2 → VM1)
gcloud compute ssh vm3-data --zone=us-central1-a --internal-ip -- \
  "cd ~/quetxal && docker compose pull && docker compose up -d"

gcloud compute ssh vm2-business --zone=us-central1-a --internal-ip -- \
  "cd ~/quetxal && docker compose pull && docker compose up -d"

gcloud compute ssh vm1-presentation --zone=us-central1-a -- \
  "cd ~/quetxal && docker compose pull && docker compose up -d"
```

---

## 10. Limpieza

```bash
# Detener servicios
gcloud compute ssh vm1-presentation --zone=us-central1-a -- "cd ~/quetxal && docker compose down"
gcloud compute ssh vm2-business --zone=us-central1-a --internal-ip -- "cd ~/quetxal && docker compose down"
gcloud compute ssh vm3-data --zone=us-central1-a --internal-ip -- "cd ~/quetxal && docker compose down"

# Eliminar VMs
gcloud compute instances delete vm1-presentation vm2-business vm3-data \
  --zone=us-central1-a --quiet

# Eliminar firewall y red
gcloud compute firewall-rules delete quetxal-internal quetxal-ssh quetxal-http --quiet
gcloud compute networks subnets delete quetxal-subnet --region=us-central1 --quiet
gcloud compute networks delete quetxal-vpc --quiet
```

---

## Estructura de archivos

```
├── scripts/build-and-push.sh                    # Build + push a Artifact Registry
├── deployment/
│   ├── staging/
│   │   ├── vm1-presentation/
│   │   │   └── docker-compose.yml               # VM1 compose
│   │   ├── vm2-business/
│   │   │   └── docker-compose.yml               # VM2 compose
│   │   ├── vm3-data/
│   │   │   ├── docker-compose.yml               # VM3 compose
│   │   │   └── ddl/                             # DDL scripts por servicio
│   │   └── README.md                            # Documentacion staging
│   └── kubernetes/                              # Deploy GKE (release)
└── docs/DEPLOY.md                               # Esta guía
```

> **Nota**: El deploy automatico a staging se ejecuta via GitHub Actions cuando se hace push a `develop`.
> Ver `.github/workflows/ci.yml` job `deploy-staging` y `deployment/staging/README.md`.
