#!/usr/bin/env bash
#
# run_test.sh — Ejecuta prueba de carga con Locust y genera reporte HTML.
#
# Uso:
#   ./run_test.sh
#
# Variables de entorno (todas opcionales):
#   API_BASE_URL         URL base del API Gateway (default: http://localhost:3000)
#   USERS                Usuarios concurrentes pico (default: 50)
#   SPAWN_RATE           Usuarios creados por segundo (default: 5)
#   RUN_TIME             Duración de la prueba ej. 60s, 5m, 10m (default: 2m)
#   TEST_USER_EMAIL      Email login prueba (default: loadtest@quetxal.tv)
#   TEST_USER_PASSWORD   Password login prueba (default: LoadTest123!)
#   TEST_USER_COUNT      Usuarios reales a preparar antes de la carga (default: 50)
#   TEST_USER_PREFIX     Prefijo emails generados (default: loadtest)
#   TEST_USER_DOMAIN     Dominio emails generados (default: test.local)
#   PREPARE_USERS_BEFORE_RUN Prepara usuarios antes de iniciar Locust (default: true)
#   TEST_ADMIN_EMAIL     Email admin prueba (default: admin123@gmail.com)
#   TEST_ADMIN_PASSWORD  Password admin prueba (default: admin123)
#   OUTPUT_DIR           Directorio de salida para reportes (default: reports/locust)
#
# Ejemplos:
#   # Prueba ligera local
#   API_BASE_URL=http://localhost:3000 USERS=20 RUN_TIME=30s ./run_test.sh
#
#   # Prueba de estrés en nube
#   API_BASE_URL=https://quetxal.example.com USERS=500 SPAWN_RATE=20 RUN_TIME=10m ./run_test.sh

set -euo pipefail

# ── Cargar .env si existe ────────────────────────────────────────────────────
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
if [ -f "${SCRIPT_DIR}/.env" ]; then
    set -a
    source "${SCRIPT_DIR}/.env"
    set +a
    echo -e "\033[0;34m✓ .env cargado desde scripts/locust/.env\033[0m"
fi

# ── Configuración ────────────────────────────────────────────────────────────

API_BASE_URL="${API_BASE_URL:-http://localhost:3000}"
USERS="${USERS:-50}"
SPAWN_RATE="${SPAWN_RATE:-5}"
RUN_TIME="${RUN_TIME:-2m}"
OUTPUT_DIR="${OUTPUT_DIR:-reports/locust}"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
REPORT_NAME="load_test_${TIMESTAMP}"
LOCUSTFILE="${SCRIPT_DIR}/locustfile.py"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"
if [ -d "/reports" ]; then
    OUTPUT_BASE="/reports"
else
    OUTPUT_BASE="${PROJECT_ROOT}/${OUTPUT_DIR}"
fi

# Colores para salida
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BLUE='\033[0;34m'
NC='\033[0m'

echo -e "${BLUE}══════════════════════════════════════════════════════════${NC}"
echo -e "${BLUE}  Quetxal TV — Prueba de Carga con Locust${NC}"
echo -e "${BLUE}══════════════════════════════════════════════════════════${NC}"
echo ""
echo -e "  API Base URL   : ${GREEN}${API_BASE_URL}${NC}"
echo -e "  Usuarios       : ${GREEN}${USERS}${NC}"
echo -e "  Spawn rate     : ${GREEN}${SPAWN_RATE} u/s${NC}"
echo -e "  Duración       : ${GREEN}${RUN_TIME}${NC}"
echo -e "  Output dir     : ${GREEN}${OUTPUT_DIR}${NC}"
echo ""

# ── Validaciones ─────────────────────────────────────────────────────────────

if ! command -v locust &>/dev/null; then
    echo -e "${YELLOW}Locust no encontrado. Instalando...${NC}"
    pip install locust
fi

if [ ! -f "${LOCUSTFILE}" ]; then
    echo -e "${RED}ERROR: No se encontró ${LOCUSTFILE}${NC}"
    exit 1
fi

# Verificar que el API Gateway responde antes de lanzar la prueba
echo -e "${YELLOW}Verificando conectividad con API Gateway...${NC}"
if curl -sf --max-time 10 "${API_BASE_URL}/api/health" > /dev/null 2>&1; then
    echo -e "${GREEN}✓ API Gateway responde OK${NC}"
else
    echo -e "${RED}✗ ADVERTENCIA: El API Gateway no respondió en ${API_BASE_URL}/api/health${NC}"
    echo -e "${YELLOW}  La prueba continuará, pero puede fallar si el servicio no está arriba.${NC}"
fi
echo ""

# ── Crear directorio de salida ───────────────────────────────────────────────

mkdir -p "${OUTPUT_BASE}"

# Exportar variables para el locustfile
export API_BASE_URL
export TEST_USER_EMAIL="${TEST_USER_EMAIL:-loadtest@quetxal.tv}"
export TEST_USER_PASSWORD="${TEST_USER_PASSWORD:-LoadTest123!}"
export TEST_USER_COUNT="${TEST_USER_COUNT:-50}"
export TEST_USER_PREFIX="${TEST_USER_PREFIX:-loadtest}"
export TEST_USER_DOMAIN="${TEST_USER_DOMAIN:-test.local}"
export PREPARE_USERS_BEFORE_RUN="${PREPARE_USERS_BEFORE_RUN:-true}"
export PREPARE_USERS_ON_START="${PREPARE_USERS_ON_START:-false}"
export TEST_ADMIN_EMAIL="${TEST_ADMIN_EMAIL:-admin123@gmail.com}"
export TEST_ADMIN_PASSWORD="${TEST_ADMIN_PASSWORD:-admin123}"

# ── Preparar usuarios reales antes de iniciar el cronómetro de Locust ─────────

if [ "${PREPARE_USERS_BEFORE_RUN}" = "true" ]; then
    echo -e "${YELLOW}Preparando usuarios reales de prueba...${NC}"
    python "${SCRIPT_DIR}/prepare_users.py"
    echo -e "${GREEN}✓ Usuarios de prueba listos${NC}"
    echo ""
fi

# ── Ejecutar Locust ──────────────────────────────────────────────────────────

echo -e "${GREEN}Iniciando prueba de carga...${NC}"
echo ""

set +e
locust \
    -f "${LOCUSTFILE}" \
    --host "${API_BASE_URL}" \
    --headless \
    --users "${USERS}" \
    --spawn-rate "${SPAWN_RATE}" \
    --run-time "${RUN_TIME}" \
    --html "${OUTPUT_BASE}/${REPORT_NAME}.html" \
    --csv "${OUTPUT_BASE}/${REPORT_NAME}" \
    --csv-full-history \
    --print-stats

EXIT_CODE=$?
set -e

echo ""

# ── Resultados ──────────────────────────────────────────────────────────────

if [ ${EXIT_CODE} -eq 0 ]; then
    echo -e "${GREEN}══════════════════════════════════════════════════════════${NC}"
    echo -e "${GREEN}   Prueba completada exitosamente${NC}"
    echo -e "${GREEN}══════════════════════════════════════════════════════════${NC}"
else
    echo -e "${RED}══════════════════════════════════════════════════════════${NC}"
    echo -e "${RED}   Prueba finalizada con código ${EXIT_CODE}${NC}"
    echo -e "${RED}══════════════════════════════════════════════════════════${NC}"
fi

echo ""
echo -e "${BLUE}Reportes generados en: ${OUTPUT_BASE}${NC}"
echo ""
ls -lh "${OUTPUT_BASE}/${REPORT_NAME}"* 2>/dev/null || true
echo ""

# ── Resumen rápido desde los CSVs ────────────────────────────────────────────

STATS_FILE="${OUTPUT_BASE}/${REPORT_NAME}_stats.csv"
if [ -f "${STATS_FILE}" ]; then
    echo -e "${BLUE}━━━━━━━━━━━━━ RESUMEN ━━━━━━━━━━━━━${NC}"
    echo ""
    printf "%-45s %12s %12s %12s %12s %12s\n" \
        "Endpoint" "Requests" "Fallos" "Avg(ms)" "Min(ms)" "Max(ms)"
    printf '%0.s─' {1..110}
    echo ""

    # Leer CSV saltando cabecera, ordenar por total requests descendente
    tail -n +2 "${STATS_FILE}" | sort -t',' -k4 -nr | head -20 | while IFS=',' read -r type name reqs fails median avg min max rest; do
        # type=GET/POST, name=endpoint, reqs=#requests, fails=#failures, avg=avg response time
        if [ "${reqs}" != "0" ] && [ "${name}" != "Aggregated" ]; then
            printf "%-45s %12s %12s %12s %12s %12s\n" \
                "$(echo "${name}" | cut -c1-45)" \
                "${reqs}" "${fails}" "${avg}" "${min}" "${max}"
        fi
    done
    echo ""
fi

echo -e "${BLUE}Abrir reporte HTML:${NC}"
echo -e "  ${GREEN}${OUTPUT_BASE}/${REPORT_NAME}.html${NC}"
echo ""

exit ${EXIT_CODE}
