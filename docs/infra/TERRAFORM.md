# Terraform — Aprovisionamiento de Infraestructura

Terraform es la pieza central de la fase IaC (Infrastructure as Code) de **Quetxal TV**. Toda la topología de Google Cloud Platform que soporta la plataforma —VPC, subredes, NAT, firewalls, instancias de base de datos externas, balanceadores y el clúster de GKE— se define en archivos `.tf` versionados dentro de este repositorio, se aplica con `terraform apply` y se destruye con `terraform destroy`.

> **Justificación del uso de Terraform.** Terraform es el estándar de facto para IaC declarativa en GCP, comparte estado a través de archivos `.tfstate` y permite revertir cambios con un solo `terraform destroy`. La principal alternativa (Pulumi) requiere mantener un lenguaje de programación completo (TypeScript/Python) en lugar de archivos HCL declarativos, lo que complica las revisiones y la auditoría. Terraform, en cambio, entrega visibilidad inmediata del plan de cambios (`terraform plan`) antes de cualquier `apply`, característica que se vuelve invaluable en equipos donde las decisiones de infraestructura deben ser revisadas antes de ejecutarse.

## 1. Marco Teórico: ¿Qué es Terraform y cómo funciona?

### 1.1 Aprovisionamiento declarativo

Terraform implementa el paradigma **declarativo** de IaC. A diferencia de un script imperativo (que enumera pasos "crea esto, luego esto, luego esto"), Terraform recibe una **descripción del estado deseado** —"necesito una VPC llamada `quetxal-vpc` con tres subredes en tres zonas, un cluster de GKE con tres nodos y un bucket de GCS"— y se encarga de:

1. Consultar el estado actual de la infraestructura.
2. Calcular el **plan de cambios** (qué recursos crear, modificar o destruir).
3. Aplicar el plan previa confirmación del usuario.

El operador no decide *cómo* llegar al estado, sólo *qué* estado quiere.

### 1.2 El archivo de estado (`terraform.tfstate`)

El estado es la fuente de verdad que conecta el código con la realidad de la nube. Contiene:

- Los IDs de cada recurso (ej. `projects/quetxal-498704/zones/us-central1-a/clusters/quetxal-gke`).
- Los atributos actuales de cada recurso.
- Las dependencias entre recursos.
- Los metadatos de los cambios que ya se aplicaron.

En Quetxal TV el estado se guarda en un **bucket de GCS remoto** (`gs://quetxal-tfstate/`) en lugar de un archivo local. Esto permite:

- **Trabajo en equipo**: varios ingenieros pueden correr `terraform plan` y ver el mismo estado.
- **Bloqueo de operaciones concurrentes** mediante lease en GCS, evitando que dos personas apliquen cambios destructivos a la vez.
- **Histórico y versionado**: cada `apply` guarda un nuevo archivo `tfstate` con un timestamp, lo que permite hacer `terraform state pull` para inspeccionar versiones anteriores.

### 1.3 Flujo de trabajo

```
┌────────────────┐    ┌────────────────┐    ┌────────────────┐
│  main.tf        │    │  terraform      │    │  terraform      │
│  (.tf files)    │ →  │  init           │ →  │  plan           │
│  (estado        │    │  (descarga      │    │  (delta vs.     │
│   deseado)      │    │   providers)    │    │   state)        │
└────────────────┘    └────────────────┘    └───────┬────────┘
                                                   │
                                                   ▼
                                          ┌────────────────┐
                                          │  terraform      │
                                          │  apply          │
                                          │  (GCP API)      │
                                          └───────┬────────┘
                                                  │
                                                  ▼
                                          ┌────────────────┐
                                          │  tfstate        │
                                          │  en GCS          │
                                          └────────────────┘
```

- **`terraform init`**: descarga los `provider` de Google Cloud y configura el backend remoto.
- **`terraform plan`**: muestra qué cambios se aplicarán sin ejecutarlos.
- **`terraform apply`**: envía las llamadas a la API de GCP y actualiza el `tfstate`.
- **`terraform destroy`**: elimina todos los recursos rastreados.

### 1.4 Proveedores y versionado

Los proveedores se declaran en `versions.tf`. Quetxal TV usa:

```hcl
terraform {
  required_version = ">= 1.5.0"
  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 5.0"
    }
    random = { source = "hashicorp/random", version = "~> 3.5" }
  }
  backend "gcs" {
    bucket = "quetxal-tfstate"
    prefix = "terraform/state"
  }
}
```

El versionado estricto previene que un cambio de provider rompa el plan en producción.

### 1.5 Módulos y separación por dominio

El código se divide por dominio de GCP:

| Módulo | Responsabilidad |
|---|---|
| `network/` | VPC, subredes, NAT, firewall, peering |
| `compute/` | VMs de base de datos externas y bastion |
| `gke/` | Cluster de Kubernetes y node pools |
| `storage/` | Buckets para multimedia, backups y TF state |
| `envs/` | Bootstrap inicial (GCS backend, APIs enable) |

Cada uno expone `variables.tf`, `main.tf`, `outputs.tf` para que los demás módulos los consuman.

---

## 2. Configuración paso a paso

### 2.1 Pre-requisitos

1. **Cuenta GCP** con proyecto creado (`sa-proyecto-498704` en este caso).
2. **Service account con permisos Owner** sobre el proyecto.
3. **GCloud CLI** instalado y autenticado.
4. **Terraform >= 1.5.0** instalado localmente.
5. **Bucket GCS** para el `tfstate` (creado por el módulo `envs/bootstrap/`).

### 2.2 Autenticación con GCloud

Antes de cualquier operación de Terraform, se autentica con GCloud:

```bash
gcloud auth login
gcloud config set project sa-proyecto-498704
gcloud auth application-default login
```

![Autenticación con gcloud](./imgs/00-gcloud-auth.png)

### 2.3 Bootstrap: crear el bucket de tfstate

La primera vez que se usa Terraform en un proyecto nuevo se necesita crear el bucket que almacenará el estado. Esto se hace con el módulo `envs/bootstrap/`:

```bash
cd infra/terraform/envs/bootstrap
terraform init
terraform apply -var-file=../../tfvars/bootstrap.tfvars.example
```

![terraform init con backend GCS](./imgs/02-terraform-init-backend-gcs.png)

### 2.4 Plan y apply de la topología principal

```bash
cd infra/terraform/envs/dev
terraform init
terraform plan -var-file=../../tfvars/dev.tfvars
terraform apply -var-file=../../tfvars/dev.tfvars
```

![terraform plan](./imgs/03-terraform-plan.png)

![terraform apply](./imgs/04-terraform-apply.png)

### 2.5 Recursos levantados

#### 2.5.1 VPC y subredes (`network/vpc.tf`, `network/subnets.tf`)

La red `quetxal-vpc` está segmentada en tres subredes —una por zona de GCP— para distribuir la carga de los nodos de GKE y aislar los servicios por tiers (presentación, negocio, datos).

![VPC en GCP](./imgs/05-gcp-vpc.png)

![Subredes en GCP](./imgs/06-gcp-subnets.png)

#### 2.5.2 Reglas de firewall (`network/firewall.tf`)

Las reglas de firewall abren únicamente los puertos necesarios (80, 443, 22 desde la VPN corporativa, 5432 desde la VPC de base de datos). El resto del tráfico está bloqueado por defecto.

![Reglas de firewall en GCP](./imgs/07-gcp-firewall.png)

#### 2.5.3 NAT gateway (`network/nat.tf`)

Cloud NAT permite que los nodos de GKE y las VMs internas salgan a internet (para descargar imágenes de Docker, hacer pull de Helm charts) sin exponer IPs públicas.

![Cloud NAT en GCP](./imgs/08-gcp-nat.png)

#### 2.5.4 Cluster de GKE (`gke/cluster.tf`)

El módulo `gke/` define el cluster Autopilot con node pools separados por tier, los Service Accounts de nodos con Workload Identity y el add-on de Cloud Logging/Monitoring para integrarse con el stack ELK y Prometheus.

```hcl
resource "google_container_cluster" "primary" {
  name     = "quetxal-gke"
  location = var.region

  enable_autopilot = true
  network          = google_compute_network.quetxal.id
  subnetwork       = google_compute_subnetwork.business.id

  workload_identity_config {
    workload_pool = "${var.project_id}.svc.id.goog"
  }
}
```

![Cluster GKE en GCP](./imgs/09-gcp-gke.png)

#### 2.5.5 VMs de base de datos externas (`compute/main.tf`)

Para las bases de datos de la capa de **Datos** se instancian VMs con discos persistentes separados (`db-auth`, `db-subscription`, `db-catalog`, `db-rating`, `db-history`, `db-notification`, `db-recommendation`). Cada VM tiene su service account restringido y firewall que sólo acepta tráfico desde la subred de negocio.

![VM de base de datos en GCP](./imgs/10-gcp-vm-db.png)

#### 2.5.6 Buckets de almacenamiento (`storage/main.tf`)

Buckets de GCS para:
- `quetxal-tfstate`: estado de Terraform.
- `quetxal-media`: contenido multimedia del catálogo (posters, backdrops, videos).
- `quetxal-backups`: snapshots de las bases de datos PostgreSQL.

![Buckets en GCP](./imgs/11-gcp-buckets.png)

### 2.6 Outputs y propagación

Los outputs de cada módulo se exponen para que el siguiente `terraform apply` (o un script de Ansible) los consuma. Por ejemplo, el endpoint público del balanceador del API Gateway se inyecta como variable en el chart de Helm:

```bash
terraform output -json | jq '.ingress_host.value'
```

---

## 3. Tabla resumen de la cobertura Terraform

| Recurso GCP | Archivo Terraform | Documentado en | Captura |
|---|---|---|---|
| Project, APIs | `versions.tf`, `providers.tf` | §2.2 | — |
| Backend GCS | `envs/bootstrap/` | §2.3 | 02-terraform-init-backend-gcs.png |
| VPC | `network/vpc.tf` | §2.5.1 | 05-gcp-vpc.png |
| Subredes | `network/subnets.tf` | §2.5.1 | 06-gcp-subnets.png |
| Firewall | `network/firewall.tf` | §2.5.2 | 07-gcp-firewall.png |
| Cloud NAT | `network/nat.tf` | §2.5.3 | 08-gcp-nat.png |
| Cluster GKE | `gke/cluster.tf` | §2.5.4 | 09-gcp-gke.png |
| VMs DB | `compute/main.tf` | §2.5.5 | 10-gcp-vm-db.png |
| Buckets | `storage/main.tf` | §2.5.6 | 11-gcp-buckets.png |

> **Justificación del uso de GCP.** Se eligió Google Cloud Platform sobre AWS/Azure porque la plataforma usa intensivamente Kubernetes para orquestar microservicios y GKE ofrece el Autopilot (cluster administrado que reduce la carga operativa de upgrades de nodos, parches de SO y versiones de Kubernetes). GCP también ofrece integraciones nativas con Cloud Logging y Cloud Monitoring, que sirven como complemento a ELK/Prometheus para la auditoría administrativa. Adicionalmente, GCP tiene free tier competitivo para los primeros 12 meses y créditos académicos disponibles para los miembros del equipo.
