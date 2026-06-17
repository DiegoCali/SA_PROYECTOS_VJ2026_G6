#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"

DOCKERHUB_USER="diego213"
TAG=""
BUILD_CONTEXT="$PROJECT_ROOT"
API_URL=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --dockerhub-user) DOCKERHUB_USER="$2"; shift 2 ;;
    --tag) TAG="$2"; shift 2 ;;
    --api-url) API_URL="$2"; shift 2 ;;
    *) echo "Uso: $0 [--dockerhub-user USER] [--tag TAG] [--api-url URL]"; exit 1 ;;
  esac
done

if [[ -z "$TAG" ]]; then
  BRANCH=$(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo "unknown")
  SHA=$(git rev-parse --short=7 HEAD 2>/dev/null || echo "0000000")
  SAFE_BRANCH=$(echo "$BRANCH" | tr '/' '-')
  TAG="${SAFE_BRANCH}-${SHA}"
fi

if [[ -z "$DOCKERHUB_USER" ]]; then
  read -rp "Docker Hub username: " DOCKERHUB_USER
fi

if ! docker info 2>/dev/null | grep -q "Username"; then
  echo "Iniciando sesion en Docker Hub..."
  docker login -u "$DOCKERHUB_USER"
fi

REGISTRY="docker.io/${DOCKERHUB_USER}"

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
      echo "[${COUNT}/${TOTAL}] No --api-url, client usara localhost:3000"
    fi
  fi

  echo ""
  echo "[${COUNT}/${TOTAL}] Building ${SERVICE}..."
  if docker build ${BUILD_ARGS} -f "${BUILD_CONTEXT}/${DOCKERFILE}" -t "${IMAGE_NAME}" "${BUILD_CONTEXT}"; then
    echo "[${COUNT}/${TOTAL}] Pushing ${IMAGE_NAME}..."
    if docker push "${IMAGE_NAME}"; then
      echo "[${COUNT}/${TOTAL}] OK ${SERVICE}"
    else
      echo "[${COUNT}/${TOTAL}] FAIL ${SERVICE} PUSH"
      FAILED+=("$SERVICE")
    fi
  else
    echo "[${COUNT}/${TOTAL}] FAIL ${SERVICE} BUILD"
    FAILED+=("$SERVICE")
  fi
done

echo ""
echo "============================================"
if [[ ${#FAILED[@]} -eq 0 ]]; then
  echo " Todos los servicios subidos correctamente."
else
  echo " Fallidos: ${FAILED[*]}"
  exit 1
fi
echo "============================================"
