# Despliegue Kubernetes - Quetxal TV

Este directorio contiene el Helm Chart para desplegar Quetxal TV en un cluster de Kubernetes (GKE).

## Requisitos del Cluster

- **3 nodos** e2-standard-2 (2 CPU, 8GB RAM, 50GB disk)
- **Kubernetes** 1.25+
- **Helm** 3.14+

## Pre-requisitos a instalar en el Cluster

Antes de ejecutar `helm upgrade --install`, instala los siguientes componentes:

### 1. cert-manager (Requerido para HTTPS)

cert-manager gestiona certificados TLS automaticamente con Let's Encrypt.

```bash
helm repo add jetstack https://charts.jetstack.io
helm repo update

helm install cert-manager jetstack/cert-manager \
  --namespace cert-manager \
  --create-namespace \
  --set installCRDs=true
```

### 2. Metrics Server (Requerido para HPA)

GKE lo incluye por defecto. Verifica que este instalado:

```bash
kubectl get deployment metrics-server -n kube-system
```

Si no existe (cluster no-GKE):

```bash
kubectl apply -f https://github.com/kubernetes-sigs/metrics-server/releases/latest/download/components.yaml
```

### 3. StorageClass (Requerido para PostgreSQL PVCs)

GKE tiene la StorageClass `standard` (pd-standard) por defecto. Verifica:

```bash
kubectl get storageclass
```

Debe existir `standard` como default. Si no existe:

```yaml
apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: standard
provisioner: kubernetes.io/gce-pd
parameters:
  type: pd-standard
reclaimPolicy: Retain
volumeBindingMode: WaitForFirstConsumer
```

## Configuracion TLS (HTTPS)

Despues de desplegar el chart y obtener el IP externo del LoadBalancer del Ingress:

1. Obtener el IP del LoadBalancer:
```bash
kubectl get svc -n quetxal-tv-prod | grep LoadBalancer
```

2. Configurar el dominio nip.io en `values.yaml`:
```yaml
nginx-ingress:
  tls:
    enabled: true
    host: "quetxal.<EXTERNAL_IP>.nip.io"
    secretName: quetxal-tls

certManager:
  email: "tu-email@ejemplo.com"
  issuerName: letsencrypt-prod
```

3. Re-deployar para activar HTTPS:
```bash
helm upgrade --install quetxal ./deployment/kubernetes \
  --namespace quetxal-tv-prod \
  --set global.image.tag=<VERSION> \
  --set global.image.repository=us-central1-docker.pkg.dev/PROJECT_ID/quetxal \
  --set global.secrets.dbPassword=<DB_PASSWORD> \
  --set global.secrets.jwtSecret=<JWT_SECRET> \
  --set global.secrets.smtpUser=<SMTP_USER> \
  --set global.secrets.smtpPassword=<SMTP_PASSWORD> \
  --set nginx-ingress.tls.host="quetxal.<EXTERNAL_IP>.nip.io" \
  --set certManager.email="<EMAIL>" \
  --atomic --timeout 10m --wait
```

## Estructura del Chart

```
kubernetes/
├── Chart.yaml                 # Chart principal
├── values.yaml                # Configuracion global
├── charts/                    # Subcharts
│   ├── api-gateway/
│   ├── auth-service/
│   ├── catalog-service/
│   ├── client/
│   ├── fx-service/
│   ├── history-service/
│   ├── nginx-ingress/
│   ├── notification-service/
│   ├── rating-service/
│   └── subscription-service/
└── templates/                 # Recursos del chart principal
    ├── secrets.yaml
    ├── db-secrets.yaml         # Secret con credenciales de BD por servicio
    ├── cluster-issuer.yaml    # ClusterIssuer Let's Encrypt
    ├── redis-deployment.yaml
    ├── redis-service.yaml
    └── ingress.yaml
```

> **Las bases de datos NO se despliegan en Kubernetes.** Viven en la **db-vm** aprovisionada con Terraform y configurada con Ansible. Ver `infra/ansible/README.md`.

## Componentes Desplegados

| Componente | Tipo | Replicas | Descripcion |
|---|---|---|---|
| api-gateway | Deployment | 2-3 | API Gateway (HTTP/REST) |
| auth-service | Deployment | 2-3 | Autenticacion y sesiones |
| auth-service-cleanup | CronJob | Bajo demanda programada | Purga permanente de cuentas inactivas |
| catalog-service | Deployment | 2-3 | Catalogo de contenido |
| subscription-service | Deployment | 2-3 | Suscripciones de usuarios |
| fx-service | Deployment | 2-3 | Tasas de cambio (usa Redis) |
| history-service | Deployment | 2-3 | Historial de reproduccion |
| notification-service | Deployment | 2-3 | Notificaciones por email |
| rating-service | Deployment | 2-3 | Calificaciones |
| client | Deployment | 2-3 | Frontend (nginx) |
| redis | Deployment | 1 | Cache para fx-service |
| nginx-ingress | Deployment | 2 | Ingress Controller + TLS |
| **db-vm (externa)** | VM | n/a | 6 PostgreSQL vía docker compose + Ansible |

## Recursos del Cluster

### Requests minimos (al arranque)

| Componente | CPU | Memoria |
|---|---|---|
| 8 backend services (2 replicas c/u) | 1600m | 2048Mi |
| client (2 replicas) | 100m | 128Mi |
| nginx-ingress (2 replicas) | 200m | 256Mi |
| redis (1 replica) | 50m | 64Mi |
| **Total** | **1950m** | **~2.5 GB** |
| _db-vm (6 Postgres externos)_ | _no cuenta para GKE_ | _no cuenta para GKE_ |

### HPA (Autoescalado)

Todos los servicios tienen HPA configurado:
- **Min:** 2 replicas
- **Max:** 3 replicas (limitado para caber en 3 nodos)
- **Target CPU:** 70%

### CronJob de mantenimiento

El chart de `auth-service` incluye un `CronJob` llamado `auth-service-cleanup`. Ejecuta la misma imagen del microservicio con `node dist/maintenance/run-inactive-user-cleanup.js`, usa el `ConfigMap` y `Secret` del servicio, y llama la función PostgreSQL `purgar_usuarios_inactivos` para purgar cuentas no administradoras cuya última actividad excede `AUTH_CLEANUP_INACTIVE_DAYS`.

Valores base:
- Schedule: `*/5 * * * *`
- Ventana de inactividad: `7` días
- Batch: `100` cuentas por ejecución
- Concurrencia: `Forbid`

## Secrets Requeridos

Los siguientes secrets se inyectan via `--set` en el deploy:

| Secret | Descripcion |
|---|---|
| `global.secrets.dbPassword` | Password de PostgreSQL |
| `global.secrets.jwtSecret` | Secret para firmar JWTs |
| `global.secrets.smtpUser` | Usuario SMTP (email) |
| `global.secrets.smtpPassword` | Password SMTP |
