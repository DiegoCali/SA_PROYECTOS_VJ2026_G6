# Terraform — Infraestructura declarativa de Quetxal TV

Aprovisionamiento declarativo de toda la infraestructura de GCP mediante Terraform.

## Marco teórico

### ¿Qué es Infrastructure as Code (IaC)?

IaC es la práctica de gestionar infraestructura mediante archivos de configuración legibles por máquina, en lugar de procesos manuales, clics en consola o scripts imperativos. Terraform es la herramienta líder de IaC multi-proveedor.

**Aprovisionamiento declarativo:** describes el *estado deseado* (qué recursos deben existir, con qué propiedades) y Terraform se encarga del *cómo* — crea, modifica o destruye recursos para alcanzar ese estado.

### Ciclo de vida de Terraform

```
        ┌────────────┐
        │   init     │  Descarga providers, configura backend
        └─────┬──────┘
              ▼
        ┌────────────┐
        │   plan     │  Calcula diff entre estado actual y deseado
        └─────┬──────┘
              ▼
        ┌────────────┐
        │   apply    │  Aplica cambios (idempotente)
        └─────┬──────┘
              ▼
        ┌────────────┐
        │  destroy   │  Elimina todos los recursos gestionados
        └────────────┘
```

### Archivo de estado (`terraform.tfstate`)

Terraform persiste el mapeo entre los recursos declarados y los recursos reales en la nube en un archivo JSON llamado **state**. Este archivo es crítico porque:

- Permite a Terraform saber qué recursos ya existen (evita duplicados).
- Registra dependencias entre recursos.
- Contiene metadatos sensibles (IPs, IDs, outputs).
- Se corrompe si dos operadores aplican cambios en paralelo.

**Solución:** **Remote state** con **state locking**. En este proyecto, el state vive en un bucket de GCS (`gs://quetxal-tfstate`) que provee:

- **Almacenamiento centralizado:** el state no se pierde si la PC del operador falla.
- **State locking:** un objeto GCS bloquea operaciones concurrentes; un segundo `apply` espera al primero.
- **Versionado:** GCS mantiene historial; se puede recuperar un state anterior con `gsutil cp`.

Más detalles en [`docs/infra/disaster-recovery.md`](../../docs/infra/disaster-recovery.md).

### Workload Identity Federation (WIF)

Mecanismo de GCP que permite a GitHub Actions autenticarse a GCP **sin llaves JSON**. En este proyecto, el WIF y la Service Account para CI/CD **ya existen** y Terraform los recibe como variables de entrada (`var.wif_provider`, `var.wif_sa_email`). Terraform no tiene permisos para crearlos.

### Módulos, providers y variables

- **Provider:** plugin que habla con una API (en este caso `hashicorp/google`).
- **Módulo:** agrupación lógica de recursos (en este proyecto: `network/`, `compute/`, `gke/`, `storage/`).
- **Variables:** parámetros de entrada declarados en `variables.tf` y provistos en `*.tfvars`.

## Prerrequisitos

- [Terraform](https://developer.hashicorp.com/terraform/install) ≥ 1.6
- [Google Cloud SDK](https://cloud.google.com/sdk/docs/install) (`gcloud`)
- Permisos sobre el proyecto GCP: `roles/owner` o permisos específicos sobre los servicios creados.
- Workload Identity Federation y Service Account ya creados (provistos en `tfvars`).

```bash
gcloud auth application-default login
gcloud config set project sa-proyecto-498704
```

## Estructura del código

```
terraform/
├── versions.tf             # Versiones de providers
├── providers.tf            # Configuración del provider google
├── variables.tf            # Variables globales
├── locals.tf               # Valores derivados
├── data.tf                 # Data sources (WIF, SA, project)
├── network/                # VPC, subredes, firewall, NAT
├── compute/                # db-vm, llaves SSH
├── gke/                    # Clúster GKE VPC-native
├── storage/                # Buckets (tfstate, backups)
├── envs/
│   ├── bootstrap/          # Fase 0: crea el bucket tfstate
│   └── dev/                # Fase 1+: aplica toda la infra
├── tfvars/                 # Archivos .tfvars.example
└── scripts/                # Scripts auxiliares (generador de secrets)
```

## Configuración paso a paso

> A continuación se documenta el flujo completo. **Las capturas de pantalla se insertan en los bloques `<!-- CAPTURA -->` que el operador completará manualmente.**

### 1. Autenticación

```bash
gcloud auth application-default login
gcloud config set project sa-proyecto-498704
```

<!-- CAPTURA: 00-gcloud-auth.png -->
![Autenticación con gcloud](./imgs/00-gcloud-auth.png)

### 2. Bootstrap: crear el bucket para el tfstate

Esta fase se ejecuta **una sola vez**. Crea el bucket donde vivirá el state remoto.

```bash
cd infra/terraform/envs/bootstrap
terraform init
terraform apply
```

### 3. Migración a remote state y apply del entorno dev

```bash
cd ../dev
terraform init
# Terraform detecta el bloque `backend "gcs"` y pregunta si desea migrar el state de local a GCS.
# Responder "yes".
terraform plan -var-file=../../tfvars/dev.tfvars
terraform apply -var-file=../../tfvars/dev.tfvars
```

<!-- CAPTURA: 02-terraform-init-backend-gcs.png -->
![Terminal mostrando `terraform init` con backend GCS](./imgs/02-terraform-init-backend-gcs.png)

<!-- CAPTURA: 03-terraform-plan.png -->
![Terminal mostrando `terraform plan`](./imgs/03-terraform-plan.png)

<!-- CAPTURA: 04-terraform-apply.png -->
![Terminal mostrando `terraform apply`](./imgs/04-terraform-apply.png)

### 4. Verificación en consola GCP

Una vez finalizado el `apply`, validar cada recurso en la consola web.

### Notas sobre la arquitectura de red

- **Nodos GKE con IP pública efímera:** los nodos del cluster obtienen IP pública por default (`enable_private_nodes = false`). Esto es **deliberado**: charts como `ingress-nginx` y `cert-manager` descargan imágenes de `registry.k8s.io`, lo que requiere egress directo a Internet desde los nodos. Una alternativa (NAT cubriendo la subred GKE) añade superficie de Terraform sin beneficio claro para un proyecto académico.
- **db-vm sigue privada:** la VM de bases de datos está en `subnet-compute` sin IP pública. Sale a Internet únicamente a través del Cloud NAT (`infra/terraform/network/nat.tf`) para `apt update` y descargas del paquete de PostgreSQL.
- **Endpoint del API server público:** el plano de control permanece accesible públicamente (`enable_private_endpoint = false`) con `master_authorized_networks_config` abierto a `0.0.0.0/0`. La seguridad real se delega a Workload Identity Federation + Service Account.

<!-- CAPTURA: 05-gcp-vpc.png -->
![Consola GCP → VPC network → VPCs, mostrando `vpc-quetxal`](./imgs/05-gcp-vpc.png)

<!-- CAPTURA: 06-gcp-subnets.png -->
![Consola GCP → VPC network → Subnets, mostrando `subnet-gke` y `subnet-compute`](./imgs/06-gcp-subnets.png)
      
<!-- CAPTURA: 07-gcp-firewall.png -->
![Consola GCP → VPC network → Firewall, mostrando reglas de acceso a `subnet-compute`](./imgs/07-gcp-firewall.png)

<!-- CAPTURA: 08-gcp-nat.png -->
![Consola GCP → VPC network → Cloud NAT, mostrando `nat-quetxal`](./imgs/08-gcp-nat.png)

<!-- CAPTURA: 09-gcp-gke.png -->
![Consola GCP → Kubernetes Engine → Clusters, mostrando el nuevo clúster con VPC-native, Workload Identity habilitado, nodos con IP pública (egress directo a Internet para pull de imágenes de registry.k8s.io).](./imgs/09-gcp-gke.png)

<!-- CAPTURA: 10-gcp-vm-db.png -->
![Consola GCP → Compute Engine → VM instances, mostrando `db-vm` (e2-medium) con IP privada, sin IP pública externa.](./imgs/10-gcp-vm-db.png)


<!-- CAPTURA: 11-gcp-buckets.png -->
![Consola GCP → Cloud Storage → Buckets, mostrando `quetxal-tfstate` y `quetxal-backups`](./imgs/11-gcp-buckets.png)

## Outputs

| Output | Descripción | Sensible |
|---|---|---|
| `vpc_id` | ID de la VPC | no |
| `subnet_gke_id` | ID de la subred para GKE | no |
| `subnet_compute_id` | ID de la subred para VMs | no |
| `gke_cluster_name` | Nombre del clúster GKE | no |
| `gke_endpoint` | API server del clúster | sí |
| `gke_ca_cert` | Certificado del API server | sí |
| `db_vm_private_ip` | IP privada de la VM de bases de datos | no |
| `db_vm_public_ip` | IP pública de la db-vm (proyecto académico, sin bastion) | no |
| `db_vm_ssh_private_key` | Llave SSH para Ansible (descargar y guardar en `~/.ssh/quetxal_gcp`) | **sí** |
| `db_password` | Password de las BDs PostgreSQL | **sí** |
| `db_vm_sa_email` | Service account de la db-vm | no |
| `backup_bucket_name` | Nombre del bucket de backups | no |
| `ingress_static_ip` | IP reservada para el Ingress | no |
| `tfstate_bucket_name` | Nombre del bucket del state (informativo) | no |

Para obtener un output:

```bash
terraform output db_vm_private_ip
terraform output -raw db_vm_ssh_private_key > ~/.ssh/quetxal_gcp
chmod 600 ~/.ssh/quetxal_gcp
```