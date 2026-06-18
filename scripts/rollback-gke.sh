#!/usr/bin/env bash
set -euo pipefail

NAMESPACE="${NAMESPACE:-quetxal-tv-prod}"
RELEASE_NAME="${RELEASE_NAME:-quetxal}"
REVISION=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --namespace) NAMESPACE="$2"; shift 2 ;;
    --release) RELEASE_NAME="$2"; shift 2 ;;
    --revision) REVISION="$2"; shift 2 ;;
    *) echo "Uso: $0 [--namespace NS] [--release NAME] [--revision REV]"; exit 1 ;;
  esac
done

echo "============================================"
echo " Rollback GKE - Quetxal TV"
echo " Namespace: ${NAMESPACE}"
echo "============================================"

SERVICES=(
  "api-gateway"
  "auth-service"
  "catalog-service"
  "subscription-service"
  "fx-service"
  "history-service"
  "notification-service"
  "rating-service"
  "client"
)

if helm status "${RELEASE_NAME}" -n "${NAMESPACE}" &>/dev/null; then
  echo "Helm release found. Running helm rollback..."
  if [[ -n "$REVISION" ]]; then
    helm rollback "${RELEASE_NAME}" "${REVISION}" -n "${NAMESPACE}" --wait --timeout 5m
  else
    helm rollback "${RELEASE_NAME}" -n "${NAMESPACE}" --wait --timeout 5m
  fi
  echo "Helm rollback completed."
  exit 0
fi

echo "No Helm release found. Falling back to kubectl rollout undo..."

for SERVICE in "${SERVICES[@]}"; do
  echo "Rolling back ${SERVICE}..."
  if kubectl rollout undo "deployment/${SERVICE}" -n "${NAMESPACE}"; then
    echo "  OK: ${SERVICE} rolled back"
  else
    echo "  WARN: ${SERVICE} rollout undo failed or deployment not found"
  fi
done

echo ""
echo "Waiting for deployments to stabilize..."
for SERVICE in "${SERVICES[@]}"; do
  kubectl rollout status "deployment/${SERVICE}" -n "${NAMESPACE}" --timeout=120s 2>/dev/null || true
done

echo ""
echo "============================================"
echo " Rollback completed."
echo "============================================"
