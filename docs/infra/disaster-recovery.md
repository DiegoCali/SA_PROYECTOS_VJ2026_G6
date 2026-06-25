# Disaster Recovery — Terraform

Procedimiento para recuperar el control de la infraestructura si la PC del operador falla.

## Escenario

La PC donde se aplicó `terraform apply` se rompe, se pierde, o se formatea. El bucket `quetxal-tfstate` **sigue existiendo en GCS** (es la fuente de verdad). Desde cualquier otra PC con gcloud configurado, puedes retomar el control.

## Requisitos en la nueva PC

- `gcloud` CLI instalado y autenticado: `gcloud auth application-default login`.
- Permisos sobre el proyecto GCP (los mismos que se usaron en el apply original).
- Acceso al bucket `gs://quetxal-tfstate` (por defecto cualquier SA con `roles/storage.objectAdmin` puede leerlo).
- Terraform ≥ 1.6.
- Este repositorio clonado.

## Procedimiento

```bash
# 1. Clonar el repo (o copiar al menos infra/terraform/).
git clone <repo-url> quetxal-tv
cd quetxal-tv

# 2. Autenticarse a GCP.
gcloud auth application-default login
gcloud config set project sa-proyecto-498704

# 3. Editar tfvars con tu IP actual.
cp infra/terraform/tfvars/dev.tfvars.example infra/terraform/tfvars/dev.tfvars
# Editar dev.tfvars: operator_public_ip = "<tu IP actual>"

# 4. Inicializar Terraform apuntando al bucket remoto.
cd infra/terraform/envs/dev
terraform init
# Terraform descargará el state desde gs://quetxal-tfstate/dev/.

# 5. Verificar que el state coincide con la realidad.
terraform plan -var-file=../../tfvars/dev.tfvars
# Si todo está sincronizado: "No changes. Infrastructure is up-to-date."

# 6. Si necesitas destruir TODO (por ejemplo, fin de semestre).
terraform destroy -var-file=../../tfvars/dev.tfvars
```

## Cosas que NO se pueden recuperar del state

- **Llave SSH privada de la db-vm** (`db_vm_ssh_private_key`): Terraform la genera con `tls_private_key` y la guarda en el state. Si el bucket está accesible, **se puede recuperar** con:
  ```bash
  terraform output -raw db_vm_ssh_private_key > ~/.ssh/quetxal_gcp
  chmod 600 ~/.ssh/quetxal_gcp
  ```
- **Password de las BDs** (`db_password`): igual, está en el state.
  ```bash
  terraform output -raw db_password
  ```
- **Archivos locales** (`.tfvars`, `vault.yml`, `~/.ssh/quetxal_gcp`): **no se pueden recuperar**. Si los perdiste, tendrás que:
  - Volver a crear el `vault.yml` con `ansible-vault`.
  - Volver a generar la SSH key (Terraform la rotará al re-aplicar — esto puede tumbar la db-vm y requerir re-aplicar Ansible).

## Buenas prácticas para minimizar el riesgo

- Mantén el `vault.yml` cifrado en un gestor de passwords (1Password, Bitwarden, etc.).
- No commitear nunca secretos en claro.
- Si rotas la IP pública del operador, actualiza `operator_public_ip` en el tfvars **antes** del siguiente `apply` para no perder acceso SSH.
