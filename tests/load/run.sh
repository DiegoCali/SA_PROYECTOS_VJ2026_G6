#!/usr/bin/env bash
# Run a Locust load test against a Quetxal TV deployment.
#
# Usage:
#   tests/load/run.sh <base_url> [users] [spawn_rate] [run_time]
#
# Examples:
#   tests/load/run.sh http://localhost:3000
#   tests/load/run.sh https://quetxal.1.2.3.4.nip.io 100 10 3m
#
# Outputs:
#   reports/load/load-report.html
#   reports/load/load_stats.csv
#   reports/load/load_failures.csv

set -euo pipefail

HOST="${1:-${SMOKE_BASE_URL:-http://localhost:3000}}"
USERS="${2:-100}"
SPAWN_RATE="${3:-10}"
RUN_TIME="${4:-3m}"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"
REPORT_DIR="${REPO_ROOT}/reports/load"
VENV_DIR="${SCRIPT_DIR}/.venv"

mkdir -p "${REPORT_DIR}"

if [[ ! -d "${VENV_DIR}" ]]; then
  echo "[locust] creating virtualenv at ${VENV_DIR}"
  python3 -m venv "${VENV_DIR}"
fi

# shellcheck disable=SC1091
source "${VENV_DIR}/bin/activate"

pip install --quiet --upgrade pip
pip install --quiet -r "${SCRIPT_DIR}/requirements.txt"

echo "[locust] target=${HOST} users=${USERS} spawn_rate=${SPAWN_RATE} time=${RUN_TIME}"

locust \
  -f "${SCRIPT_DIR}/locustfile.py" \
  --host="${HOST}" \
  --headless \
  -u "${USERS}" \
  -r "${SPAWN_RATE}" \
  --run-time "${RUN_TIME}" \
  --html "${REPORT_DIR}/load-report.html" \
  --csv "${REPORT_DIR}/load" \
  --only-summary
