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
├── compute/                # db-vm, bastion-vm, llaves SSH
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
> **Descripción de la captura:** terminal mostrando `gcloud auth application-default login` y la URL de autorización, o la confirmación de credenciales configuradas.

### 2. Bootstrap: crear el bucket para el tfstate

Esta fase se ejecuta **una sola vez**. Crea el bucket donde vivirá el state remoto.

```bash
cd infra/terraform/envs/bootstrap
terraform init
terraform apply
```

<!-- CAPTURA: 01-bootstrap-tfstate.png -->
> **Descripción:** terminal con `terraform apply` mostrando `Apply complete! Resources: 1 added, 0 changed, 0 destroyed.` y el bucket `quetxal-tfstate` listado en la consola GCP.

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
> **Descripción:** terminal con `terraform init` mostrando la inicialización del backend GCS y el mensaje de migración de state.

<!-- CAPTURA: 03-terraform-plan.png -->
> **Descripción:** terminal con `terraform plan` mostrando el diff completo: VPC, subredes, firewall, NAT, db-vm, bastion-vm, GKE, buckets, IAM.

<!-- CAPTURA: 04-terraform-apply.png -->
> **Descripción:** terminal con `terraform apply` mostrando `Apply complete!` con todos los recursos creados (N added).

### 4. Verificación en consola GCP

Una vez finalizado el `apply`, validar cada recurso en la consola web.

<!-- CAPTURA: 05-gcp-vpc.png -->
> **Descripción:** consola GCP → VPC network → lista de redes, mostrando `quetxal-vpc` en modo custom.

<!-- CAPTURA: 06-gcp-subnets.png -->
> **Descripción:** consola GCP → VPC network → Subnets, mostrando `subnet-gke` con su secondary range para pods (`gke-pods`) y services (`gke-services`), y `subnet-compute`.

<!-- CAPTURA: 07-gcp-firewall.png -->
> **Descripción:** consola GCP → VPC network → Firewall, mostrando las reglas `allow-ssh-bastion`, `allow-gke-to-dbs`, `allow-intra-vpc`, `allow-health-checks`.

<!-- CAPTURA: 08-gcp-nat.png -->
> **Descripción:** consola GCP → Network services → Cloud NAT, mostrando el router y NAT configurados para `subnet-compute`.

<!-- CAPTURA: 09-gcp-gke.png -->
> **Descripción:** consola GCP → Kubernetes Engine → Clusters, mostrando el nuevo clúster con VPC-native, Workload Identity habilitado, private nodes.

<!-- CAPTURA: 10-gcp-vm-db.png -->
> **Descripción:** consola GCP → Compute Engine → VM instances, mostrando `db-vm` (e2-medium) con IP privada, sin IP pública externa.

<!-- CAPTURA: 11-gcp-vm-bastion.png -->
> **Descripción:** consola GCP → Compute Engine → VM instances, mostrando `bastion-vm` (e2-micro) con IP pública estática.

<!-- CAPTURA: 12-gcp-buckets.png -->
> **Descripción:** consola GCP → Cloud Storage → Buckets, mostrando `quetxal-tfstate` y `quetxal-db-backups`.

### 5. Disaster recovery (prueba de remote state)

Para demostrar que el state remoto permite operar desde otra PC:

```bash
# En una segunda PC con gcloud + terraform + acceso al bucket:
gcloud auth application-default login
cd infra/terraform/envs/dev
terraform init -backend-config="bucket=quetxal-tfstate"
terraform plan
# El plan debe mostrar "No changes" si nada ha cambiado desde el último apply.
```

<!-- CAPTURA: 13-disaster-recovery-test.png -->
> **Descripción:** terminal de una segunda PC mostrando `terraform plan` con "No changes. Infrastructure is up-to-date." — evidencia de que el state remoto funciona y no depende de la PC original.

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
| `db_vm_ssh_private_key` | Llave SSH para Ansible (descargar y guardar en `~/.ssh/quetxal_gcp`) | **sí** |
| `bastion_public_ip` | IP pública del bastion | no |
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

## Buenas prácticas aplicadas

- **Remote state** con versioning y locking (GCS).
- **Variables sensibles** marcadas con `sensitive = true`.
- **Outputs sensibles** solo accesibles con `terraform output -raw`.
- **Sin secretos en tfvars** — `dbPassword` se genera con `random_password` y se persiste en el state (cifrado en el bucket).
- **Separación por entornos** (`bootstrap/`, `dev/`, futura `prod/`).
- **Nomenclatura consistente** vía `local.name_prefix`.
- **Etiquetas (`labels`)** en todos los recursos para costeo y organización.
