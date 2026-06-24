# Secretos para GitHub Actions

Tabla con todos los secrets que el workflow de CI/CD necesita. Divididos en:

- **Nuevos**: generados por Terraform al hacer `apply`; los emite el script `scripts/generate-github-secrets.sh`.
- **Existentes**: provistos manualmente por el equipo (Terraform no tiene permisos para crearlos).

## Secrets nuevos (generados por Terraform)

| Secret | Cómo obtenerlo |
|---|---|
| `GCP_CLUSTER` | `terraform output -raw gke_cluster_name` |
| `GCP_ZONE` | literal: `us-central1-a` |
| `DB_VM_HOST` | `terraform output -raw db_vm_private_ip` |
| `DB_VM_SSH_KEY` | `terraform output -raw db_vm_ssh_private_key` (guardar como archivo) |
| `DB_PASSWORD` | `terraform output -raw db_password` |
| `INGRESS_STATIC_IP` | `terraform output -raw ingress_static_ip` |
| `BACKUP_BUCKET` | `terraform output -raw backup_bucket_name` |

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
| `GCP_SERVICE_ACCOUNT` | ya creado fuera de Terraform | `github-actions@sa-proyecto-498704.iam.gserviceaccount.com` |
| `DOCKERHUB_USERNAME` | cuenta DockerHub del equipo | |
| `DOCKERHUB_TOKEN` | access token de DockerHub | |
| `JWT_SECRET` | valor del vault Ansible | generado localmente con `openssl rand -hex 32` |
| `SMTP_USER` | correo del equipo | |
| `SMTP_PASSWORD` | app password del correo | |
| `STORAGE_ENDPOINT` | valor del vault | endpoint de GCS o MinIO |
| `STORAGE_REGION` | `us-central1` | |
| `STORAGE_ACCESS_KEY` | valor del vault | |
| `STORAGE_SECRET_KEY` | valor del vault | |
| `STORAGE_BUCKET` | `quetxal-media` | |
| `STORAGE_PUBLIC_BASE_URL` | CDN/GCS public URL | |
| `STORAGE_FORCE_PATH_STYLE` | `true` | |
| `STORAGE_MAX_UPLOAD_BYTES` | `629145600` | |
| `CERT_MANAGER_EMAIL` | correo del equipo para Let's Encrypt | |
| `ANSIBLE_VAULT_PASSWORD` | la contraseña del vault local | solo si el workflow `infra-ansible` necesita descifrar |

## Configuración con `gh` CLI

```bash
# Ejemplo: configurar un secret manualmente
gh secret set GCP_PROJECT_ID --body "sa-proyecto-498704"

# Listar todos los secrets
gh secret list

# Borrar uno
gh secret delete NOMBRE_DEL_SECRET
```
