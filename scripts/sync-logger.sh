#!/usr/bin/env bash
# Sync the canonical JSON logger from src/common/logger/logger.ts into
# every microservice that has a Docker build context. Each per-service
# copy ships inside the service directory so the Dockerfile's
# `COPY src/<service>/ ./` step picks it up automatically.
#
# Run after editing the canonical logger:
#   scripts/sync-logger.sh

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CANONICAL="${REPO_ROOT}/src/api-gateway/src/common/logger/logger.ts"

if [[ ! -f "${CANONICAL}" ]]; then
  echo "Canonical logger not found at ${CANONICAL}" >&2
  exit 1
fi

for svc in api-gateway auth-service catalog-service fx-service notification-service subscription-service watch-party-service; do
  target="${REPO_ROOT}/src/${svc}/src/common/logger/logger.ts"
  if [[ "${svc}" == "api-gateway" ]]; then
    target="${REPO_ROOT}/src/api-gateway/src/common/logger/logger.ts"
  fi
  mkdir -p "$(dirname "${target}")"
  cp "${CANONICAL}" "${target}"
  echo "synced → ${target}"
done
