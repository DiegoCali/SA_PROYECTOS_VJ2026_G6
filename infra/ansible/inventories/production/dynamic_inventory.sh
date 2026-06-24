#!/usr/bin/env bash
#
# Genera el archivo hosts.ini a partir de los outputs de Terraform.
# Asume que ya corriste `terraform apply` en envs/dev.
#
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TF_DIR="${SCRIPT_DIR}/../../../terraform/envs/dev"
TEMPLATE="${SCRIPT_DIR}/hosts.ini.example"
OUTPUT="${SCRIPT_DIR}/hosts.ini"

if [[ ! -d "${TF_DIR}" ]]; then
  echo "ERROR: no se encontró el directorio ${TF_DIR}" >&2
  exit 1
fi

if ! command -v terraform >/dev/null 2>&1; then
  echo "ERROR: terraform no está instalado." >&2
  exit 1
fi

cd "${TF_DIR}"
if ! terraform output -json >/dev/null 2>&1; then
  echo "ERROR: terraform no está inicializado o no hay state. Ejecuta 'terraform init && terraform apply' primero." >&2
  exit 1
fi

DB_VM_IP=$(terraform output -raw db_vm_public_ip)

sed -e "s|PLACEHOLDER_DB_VM_IP|${DB_VM_IP}|g" \
    "${TEMPLATE}" > "${OUTPUT}"

echo "Inventario generado en: ${OUTPUT}"
cat "${OUTPUT}"
