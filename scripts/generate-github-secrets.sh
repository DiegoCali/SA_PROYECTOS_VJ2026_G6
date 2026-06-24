#!/usr/bin/env bash
#
# Genera los `gh secret set` commands a partir de los outputs de Terraform.
# NO imprime secretos en claro: los pasa directamente a `gh secret set`.
#
# Requisitos:
#   - gh CLI autenticado: `gh auth login`
#   - terraform CLI configurado y con apply aplicado en envs/dev
#
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TF_DIR="${SCRIPT_DIR}/../../infra/terraform/envs/dev"

if [[ ! -d "${TF_DIR}" ]]; then
  echo "ERROR: no se encontró el directorio ${TF_DIR}" >&2
  exit 1
fi

cd "${TF_DIR}"

if ! terraform output -json >/dev/null 2>&1; then
  echo "ERROR: terraform no está inicializado o no hay state. Ejecuta 'terraform init && terraform apply' primero." >&2
  exit 1
fi

require_env() {
  local var_name="$1"
  if [[ -z "${!var_name:-}" ]]; then
    echo "ERROR: la variable de entorno ${var_name} es requerida (o pásala como argumento)." >&2
    exit 1
  fi
}

set_secret() {
  local name="$1"
  local value="$2"
  echo "  gh secret set ${name} --body '<hidden>'"
  if [[ -n "${DRY_RUN:-}" ]]; then
    return
  fi
  echo "${value}" | gh secret set "${name}" --body -
}

# Outputs de Terraform (todos vienen del apply de envs/dev).
DB_VM_HOST=$(terraform output -raw db_vm_private_ip)
DB_VM_SSH_KEY=$(terraform output -raw db_vm_ssh_private_key)
DB_PASSWORD=$(terraform output -raw db_password)
GCP_CLUSTER=$(terraform output -raw gke_cluster_name)
INGRESS_IP=$(terraform output -raw ingress_static_ip)
BACKUP_BUCKET=$(terraform output -raw backup_bucket_name)

echo "==> Configurando secrets de GitHub Actions para el repo actual..."
echo ""

# Secretos NUEVOS generados por Terraform.
set_secret "GCP_CLUSTER"        "${GCP_CLUSTER}"
set_secret "GCP_ZONE"           "us-central1-a"
set_secret "DB_VM_HOST"         "${DB_VM_HOST}"
set_secret "DB_VM_SSH_KEY"      "${DB_VM_SSH_KEY}"
set_secret "DB_PASSWORD"        "${DB_PASSWORD}"
set_secret "INGRESS_STATIC_IP"  "${INGRESS_IP}"
set_secret "BACKUP_BUCKET"      "${BACKUP_BUCKET}"

echo ""
echo "==> Secrets existentes que NO genera este script (configurar manualmente):"
echo "  - GCP_PROJECT_ID"
echo "  - GCP_WIF_PROVIDER"
echo "  - GCP_SERVICE_ACCOUNT"
echo "  - DOCKERHUB_USERNAME / DOCKERHUB_TOKEN"
echo "  - JWT_SECRET, SMTP_USER, SMTP_PASSWORD, STORAGE_*"
echo "  - CERT_MANAGER_EMAIL"
echo "  - ANSIBLE_VAULT_PASSWORD"
echo ""
echo "Para más detalles, ver docs/infra/secretos-para-github-actions.md"
