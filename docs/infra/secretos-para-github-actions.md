# Secretos para GitHub Actions

Tabla con todos los secrets que el workflow de CI/CD necesita. Divididos en:

- **Nuevos**: generados por Terraform al hacer `apply`; los emite el script `scripts/generate-github-secrets.sh`.
- **Existentes**: provistos manualmente por el equipo (Terraform no tiene permisos para crearlos).

## Secrets nuevos (generados por Terraform)

| Secret | Cómo obtenerlo |
|---|---|
| `GCP_CLUSTER` | `terraform output -raw gke_cluster_name` |
| `GCP_ZONE` | literal: `us-central1-a` (también en `tfvars/dev.tfvars`) |
| `DB_VM_HOST` | `terraform output -raw db_vm_public_ip` (los pods de GKE acceden a la db-vm por su IP pública; el firewall `allow_gke_to_dbs` ya está abierto a `10.20.0.0/14`) |
| `DB_VM_SSH_KEY` | `terraform output -raw db_vm_ssh_private_key` (guardar como archivo, sensitive) |
| `INGRESS_STATIC_IP` | `terraform output -raw ingress_static_ip` |

> **`DB_PASSWORD` ya NO sale de Terraform.** Es el **mismo** `vault_db_password` de Ansible, definido en `infra/ansible/inventories/production/group_vars/all/vault.yml` (cifrado con ansible-vault). El operador lo setea manualmente en GitHub.
>
> **`BACKUP_BUCKET` ya no se usa.** El job `backup` fue removido de `cd-release.yml` en Iteración 5 del refactor `refactor/k8s-external-db`. El bucket `quetxal-db-backups` sigue existiendo en GCP (creado por Terraform) para backups manuales.

### Configuración rápida

Después del primer `terraform apply`, ejecuta:

```bash
./scripts/generate-github-secrets.sh
```

Este script:
1. Lee los outputs de Terraform.
2. Configura cada secret con `gh secret set`.
3. Imprime los secrets que NO genera (los existentes).

**DRY_RUN=1** para ver qué haría sin aplicar cambios:
```bash
DRY_RUN=1 ./scripts/generate-github-secrets.sh
```

## Secrets existentes (configurar manualmente)

| Secret | Origen | Notas |
|---|---|---|
| `GCP_PROJECT_ID` | literal: `sa-proyecto-498704` | |
| `GCP_WIF_PROVIDER` | ya creado fuera de Terraform | `projects/sa-proyecto-498704/locations/global/workloadIdentityPools/github-pool/providers/github-provider` |
| `GCP_SERVICE_ACCOUNT` | ya creado fuera de Terraform | `github-actions-deployer@sa-proyecto-498704.iam.gserviceaccount.com` |
| `DOCKERHUB_USERNAME` | cuenta DockerHub del equipo | |
| `DOCKERHUB_TOKEN` | access token de DockerHub | |
| `DB_PASSWORD` | **mismo `vault_db_password` de Ansible** | NO sale de Terraform; ver nota arriba |
| `JWT_SECRET` | generado localmente con `openssl rand -hex 32` | |
| `SMTP_USER` | correo del equipo | |
| `SMTP_PASSWORD` | app password del correo | |
| `STORAGE_*` (6 secrets) | manuales con `gcloud` | ver [docs/SECRETS.md](../SECRETS.md) para los comandos exactos |
| `CERT_MANAGER_EMAIL` | correo del equipo para Let's Encrypt | |
| `ANSIBLE_VAULT_PASSWORD` | la contraseña del vault local | solo si el workflow `infra-ansible` necesita descifrar |

> `STORAGE_FORCE_PATH_STYLE` y `STORAGE_MAX_UPLOAD_BYTES` también son necesarios. Los defaults en `values.yaml` son `true` y `629145600`. El api-gateway los lee de `process.env` en `src/admin/storage/storage.service.ts` y `src/admin/upload.controller.ts`.

## Configuración con `gh` CLI

```bash
# Ejemplo: configurar un secret manualmente
gh secret set GCP_PROJECT_ID --body "sa-proyecto-498704"

# Listar todos los secrets
gh secret list

# Borrar uno
gh secret delete NOMBRE_DEL_SECRET
```
