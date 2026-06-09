#!/usr/bin/env bash
set -euo pipefail

# ============================================================
# build-and-push.sh
# Construye y sube todas las imágenes de la arquitectura a
# Docker Hub. Ejecutar desde la raíz del proyecto.
#
# Uso:
#   ./scripts/build-and-push.sh
#   ./scripts/build-and-push.sh --tag v1.0.0
#   ./scripts/build-and-push.sh --dockerhub-user myuser
#   ./scripts/build-and-push.sh --dockerhub-user myuser --tag v1.0.0
# ============================================================

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"

# ---- Configuración por defecto ----
DOCKERHUB_USER="diego213"
TAG="V1.0.0"
BUILD_CONTEXT="$PROJECT_ROOT"
API_URL=""

# ---- Parseo de argumentos ----
while [[ $# -gt 0 ]]; do
  case "$1" in
    --dockerhub-user)
      DOCKERHUB_USER="$2"
      shift 2
      ;;
    --tag)
      TAG="$2"
      shift 2
      ;;
    --api-url)
      API_URL="$2"
      shift 2
      ;;
    *)
      echo "Uso: $0 [--dockerhub-user USER] [--tag TAG] [--api-url URL]"
      exit 1
      ;;
  esac
done

# ---- Pedir credenciales si no se pasaron ----
if [[ -z "$DOCKERHUB_USER" ]]; then
  read -rp "Docker Hub username: " DOCKERHUB_USER
fi

# Verificar si ya está logueado
if ! docker info 2>/dev/null | grep -q "Username"; then
  echo "Iniciando sesión en Docker Hub..."
  docker login -u "$DOCKERHUB_USER"
fi

REGISTRY="docker.io/${DOCKERHUB_USER}"

# ---- Definición de servicios ----
# Formato: nombre_servicio:dockerfile_rel
declare -A SERVICES=(
  ["api-gateway"]="src/api-gateway/Dockerfile"
  ["auth-service"]="src/auth-service/Dockerfile"
  ["subscription-service"]="src/subscription-service/Dockerfile"
  ["catalog-service"]="src/catalog-service/Dockerfile"
  ["rating-service"]="src/rating-service/Dockerfile"
  ["fx-service"]="src/fx-service/Dockerfile"
  ["history-service"]="src/history-service/Dockerfile"
  ["notification-service"]="src/notification-service/Dockerfile"
  ["client"]="src/client/Dockerfile"
)

TOTAL=${#SERVICES[@]}
COUNT=0
FAILED=()

echo "============================================"
echo " Build & Push - ${TOTAL} servicios"
echo " Registry: ${REGISTRY}"
echo " Tag: ${TAG}"
echo "============================================"

for SERVICE in "${!SERVICES[@]}"; do
  COUNT=$((COUNT + 1))
  DOCKERFILE="${SERVICES[$SERVICE]}"
  IMAGE_NAME="${REGISTRY}/${SERVICE}:${TAG}"

  BUILD_ARGS=""
  if [[ "$SERVICE" == "client" ]]; then
    if [[ -n "$API_URL" ]]; then
      BUILD_ARGS="--build-arg VITE_API_GATEWAY_URL=${API_URL}"
    else
      echo "[${COUNT}/${TOTAL}] ⚠ No se pasó --api-url, client usará localhost:3000"
    fi
  fi

  echo ""
  echo "[${COUNT}/${TOTAL}] Building ${SERVICE}..."
  if docker build ${BUILD_ARGS} -f "${BUILD_CONTEXT}/${DOCKERFILE}" -t "${IMAGE_NAME}" "${BUILD_CONTEXT}"; then
    echo "[${COUNT}/${TOTAL}] Pushing ${IMAGE_NAME}..."
    if docker push "${IMAGE_NAME}"; then
      echo "[${COUNT}/${TOTAL}] ✓ ${SERVICE} completado"
    else
      echo "[${COUNT}/${TOTAL}] ✗ ${SERVICE} PUSH fallido"
      FAILED+=("$SERVICE")
    fi
  else
    echo "[${COUNT}/${TOTAL}] ✗ ${SERVICE} BUILD fallido"
    FAILED+=("$SERVICE")
  fi
done

echo ""
echo "============================================"
if [[ ${#FAILED[@]} -eq 0 ]]; then
  echo " Todos los servicios se subieron correctamente."
else
  echo " Fallidos: ${FAILED[*]}"
  exit 1
fi
echo "============================================"
