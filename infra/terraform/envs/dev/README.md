# Entorno dev

Aprovisiona toda la infraestructura de GCP usando el bucket `quetxal-tfstate` como remote state backend.

## Prerrequisitos

1. Haber ejecutado `envs/bootstrap` al menos una vez (crea el bucket del state).
2. Tener los valores de WIF provider y Service Account **existentes** (provistos por el equipo; no se crean aquí).
3. Conocer la IP pública del operador: `curl ifconfig.me`.

## Configuración

```bash
cp ../../tfvars/dev.tfvars.example ../../tfvars/dev.tfvars
# Editar ../../tfvars/dev.tfvars con:
#   - operator_public_ip = "<tu IP>"
#   - wif_provider = "<full resource name>"
#   - wif_sa_email = "<email del SA>"
```

## Aplicar

```bash
cd infra/terraform/envs/dev

# Primera vez: init con backend GCS (migrará el state de local a GCS si existe)
terraform init

# Plan + apply
terraform plan -var-file=../../tfvars/dev.tfvars
terraform apply -var-file=../../tfvars/dev.tfvars
```

## Disaster recovery

Si la PC del operador falla, desde **cualquier otra PC** con gcloud autenticado:

```bash
gcloud auth application-default login
cd infra/terraform/envs/dev
terraform init
terraform plan -var-file=../../tfvars/dev.tfvars
# Muestra el estado actual desde GCS.
terraform destroy -var-file=../../tfvars/dev.tfvars  # si necesitas tumbar todo
```

Más detalles en [`docs/infra/disaster-recovery.md`](../../../docs/infra/disaster-recovery.md).
