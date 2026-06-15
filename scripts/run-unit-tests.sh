#!/usr/bin/env bash
set -u -o pipefail

# ============================================================
# run-unit-tests.sh
# Ejecuta pruebas unitarias locales por microservicio y genera
# un reporte HTML con el resultado de cada suite.
#
# Uso:
#   ./scripts/run-unit-tests.sh
# ============================================================

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"
REPORT_DIR="$PROJECT_ROOT/reports/unit-tests"
LOG_DIR="$REPORT_DIR/logs"
REPORT_FILE="$REPORT_DIR/unit-test-report.html"

DOCKER_AVAILABLE=0
if command -v docker >/dev/null 2>&1 && docker compose version >/dev/null 2>&1; then
  DOCKER_AVAILABLE=1
fi

mkdir -p "$LOG_DIR"

declare -a REPORT_ROWS=()
declare -a REPORT_DETAILS=()
declare -a FAILED_SERVICES=()

TOTAL=0
PASSED=0
FAILED=0
SKIPPED=0

html_escape() {
  local text="$1"
  text="${text//&/&amp;}"
  text="${text//</&lt;}"
  text="${text//>/&gt;}"
  text="${text//\"/&quot;}"
  text="${text//\'/&#39;}"
  printf '%s' "$text"
}

choose_node_runner() {
  local service_dir="$1"
  local runner="npm"

  if [[ -f "$service_dir/package.json" ]]; then
    if grep -q '"packageManager"[[:space:]]*:[[:space:]]*"pnpm@' "$service_dir/package.json" 2>/dev/null; then
      if command -v pnpm >/dev/null 2>&1; then
        runner="pnpm"
      fi
    elif [[ -f "$service_dir/pnpm-lock.yaml" ]] && command -v pnpm >/dev/null 2>&1; then
      runner="pnpm"
    fi
  fi

  printf '%s' "$runner"
}

choose_node_install_command() {
  local service_dir="$1"
  local runner
  runner="$(choose_node_runner "$service_dir")"

  if [[ "$runner" == "pnpm" ]]; then
    if [[ -f "$service_dir/pnpm-lock.yaml" ]]; then
      printf '%s' "pnpm install --frozen-lockfile"
    else
      printf '%s' "pnpm install"
    fi
  else
    if [[ -f "$service_dir/package-lock.json" ]]; then
      printf '%s' "npm ci"
    else
      printf '%s' "npm install"
    fi
  fi
}

run_in_service_container() {
  local service_dir="$1"
  local compose_service="$2"
  local workdir="$3"
  local setup_cmd="$4"
  local test_cmd="$5"
  local mount_protobufs="$6"
  local mount_node_modules="$7"
  local local_setup_cmd="${8:-$4}"

  local compose_file="$service_dir/docker-compose.yml"

  if [[ $DOCKER_AVAILABLE -eq 1 && -f "$compose_file" ]]; then
    local service_key
    service_key="$(basename "$service_dir" | tr '[:upper:]' '[:lower:]' | tr -cd '[:alnum:]')-unit-tests"

    local -a docker_args
    docker_args=(docker compose -f "$compose_file" -p "$service_key" run --rm --no-deps -T)
    docker_args+=(-v "$service_dir:$workdir")

    if [[ "$mount_protobufs" == "yes" ]]; then
      docker_args+=(-v "$PROJECT_ROOT/src/protobufs:/protobufs")
    fi

    if [[ "$mount_node_modules" == "yes" ]]; then
      docker_args+=(-v "unit-tests-${service_key}-node_modules:$workdir/node_modules")
    fi

    docker_args+=(-w "$workdir" "$compose_service" sh -lc "cd \"$workdir\" && $setup_cmd && $test_cmd")
    "${docker_args[@]}"
    return $?
  fi

  local local_cmd
  if [[ -n "$local_setup_cmd" ]]; then
    local_cmd="$local_setup_cmd && $test_cmd"
  else
    local_cmd="$test_cmd"
  fi

  (
    cd "$service_dir" &&
    sh -lc "$local_cmd"
  )
}

has_test_files() {
  local root_dir="$1"
  if [[ ! -d "$root_dir" ]]; then
    return 1
  fi

  find "$root_dir" -type f \( -name "*.spec.ts" -o -name "*.test.ts" -o -name "*_test.go" -o -name "test*.py" -o -name "test_*.py" \) 2>/dev/null | grep -q .
}

add_result() {
  local service="$1"
  local language="$2"
  local status="$3"
  local tests="$4"
  local duration="$5"
  local command="$6"
  local log_rel="$7"
  local note="$8"
  local row_class=""

  case "$status" in
    PASS) row_class="pass" ;;
    FAIL) row_class="fail" ;;
    SKIPPED) row_class="skip" ;;
  esac

  REPORT_ROWS+=("<tr class=\"$row_class\"><td>$(html_escape "$service")</td><td>$(html_escape "$language")</td><td>$(html_escape "$status")</td><td>$(html_escape "$tests")</td><td>$(html_escape "$duration")s</td><td><code>$(html_escape "$command")</code></td><td>$(html_escape "$note")</td><td>$(html_escape "$log_rel")</td></tr>")
}

append_detail() {
  local service="$1"
  local command="$2"
  local output_summary="$3"

  REPORT_DETAILS+=("<section><h2>$(html_escape "$service")</h2><p><strong>Comando:</strong> <code>$(html_escape "$command")</code></p><p><strong>Salida reciente:</strong></p><pre>$(html_escape "$output_summary")</pre></section>")
}

run_node_tests() {
  local service="$1"
  local language="$2"
  local service_dir="$3"
  local detect_root="$4"
  local compose_service="$5"

  TOTAL=$((TOTAL + 1))

  local runner
  runner="$(choose_node_runner "$service_dir")"
  local install_cmd
  install_cmd="$(choose_node_install_command "$service_dir")"
  local test_cmd="$runner test -- --runInBand --passWithNoTests"
  local sync_cmd="$runner run sync:proto"

  if ! has_test_files "$service_dir/$detect_root"; then
    SKIPPED=$((SKIPPED + 1))
    add_result "$service" "$language" "SKIPPED" "0" "0" "$runner test" "-" "No se detectaron pruebas unitarias"
    append_detail "$service" "$runner test" "No se detectaron archivos .spec.ts/.test.ts en $detect_root"
    return
  fi

  local log_file="$LOG_DIR/${service}.log"
  local log_rel="logs/${service}.log"
  local start_ts end_ts duration exit_code output_summary

  start_ts=$(date +%s)
  (
    run_in_service_container "$service_dir" "$compose_service" "/workspace" "$install_cmd && $sync_cmd" "$test_cmd" "yes" "yes"
  ) >"$log_file" 2>&1
  exit_code=$?
  end_ts=$(date +%s)
  duration=$((end_ts - start_ts))

  output_summary=$(tail -n 20 "$log_file" 2>/dev/null || true)

  if [[ $exit_code -eq 0 ]]; then
    PASSED=$((PASSED + 1))
    add_result "$service" "$language" "PASS" "ver log" "$duration" "$runner test -- --runInBand --passWithNoTests" "$log_rel" "Suite completada"
  else
    FAILED=$((FAILED + 1))
    FAILED_SERVICES+=("$service")
    add_result "$service" "$language" "FAIL" "ver log" "$duration" "$runner test -- --runInBand --passWithNoTests" "$log_rel" "Fallo en la ejecucion"
  fi

  append_detail "$service" "$runner test -- --runInBand --passWithNoTests" "$output_summary"
}

run_go_tests() {
  local service="$1"
  local language="$2"
  local service_dir="$3"
  local compose_service="$4"

  TOTAL=$((TOTAL + 1))

  local log_file="$LOG_DIR/${service}.log"
  local log_rel="logs/${service}.log"
  local start_ts end_ts duration exit_code output_summary

  start_ts=$(date +%s)
  (
    run_in_service_container "$service_dir" "$compose_service" "/workspace" "apk add --no-cache go git ca-certificates && go mod download" "go test ./..." "no" "no" ""
  ) >"$log_file" 2>&1
  exit_code=$?
  end_ts=$(date +%s)
  duration=$((end_ts - start_ts))

  output_summary=$(tail -n 20 "$log_file" 2>/dev/null || true)

  if grep -q "\[no test files\]" "$log_file"; then
    SKIPPED=$((SKIPPED + 1))
    add_result "$service" "$language" "SKIPPED" "0" "$duration" "go test ./..." "$log_rel" "No hay archivos *_test.go"
  elif [[ $exit_code -eq 0 ]]; then
    PASSED=$((PASSED + 1))
    add_result "$service" "$language" "PASS" "ver log" "$duration" "go test ./..." "$log_rel" "Suite completada"
  else
    FAILED=$((FAILED + 1))
    FAILED_SERVICES+=("$service")
    add_result "$service" "$language" "FAIL" "ver log" "$duration" "go test ./..." "$log_rel" "Fallo en la ejecucion"
  fi

  append_detail "$service" "go test ./..." "$output_summary"
}

run_python_tests() {
  local service="$1"
  local language="$2"
  local service_dir="$3"
  local compose_service="$4"

  TOTAL=$((TOTAL + 1))

  local log_file="$LOG_DIR/${service}.log"
  local log_rel="logs/${service}.log"
  local python_bin="python"
  local start_ts end_ts duration exit_code output_summary

  if command -v python3 >/dev/null 2>&1; then
    python_bin="python3"
  fi

  if ! has_test_files "$service_dir/tests"; then
    SKIPPED=$((SKIPPED + 1))
    add_result "$service" "$language" "SKIPPED" "0" "0" "$python_bin -m unittest discover -s tests -p 'test*.py'" "-" "No se detectaron pruebas Python"
    append_detail "$service" "$python_bin -m unittest discover -s tests -p 'test*.py'" "No se detectaron archivos de pruebas en tests/"
    return
  fi

  start_ts=$(date +%s)
  (
    run_in_service_container "$service_dir" "$compose_service" "/workspace" "$python_bin -m pip install --no-cache-dir -r requirements.txt pytest" "$python_bin -m pytest" "no" "no"
  ) >"$log_file" 2>&1
  exit_code=$?
  end_ts=$(date +%s)
  duration=$((end_ts - start_ts))

  output_summary=$(tail -n 20 "$log_file" 2>/dev/null || true)

  if grep -q "Ran 0 tests" "$log_file"; then
    SKIPPED=$((SKIPPED + 1))
    add_result "$service" "$language" "SKIPPED" "0" "$duration" "$python_bin -m unittest discover -s tests -p 'test*.py'" "$log_rel" "No se descubrieron pruebas Python"
  elif [[ $exit_code -eq 0 ]]; then
    PASSED=$((PASSED + 1))
    add_result "$service" "$language" "PASS" "ver log" "$duration" "$python_bin -m unittest discover -s tests -p 'test*.py'" "$log_rel" "Suite completada"
  else
    FAILED=$((FAILED + 1))
    FAILED_SERVICES+=("$service")
    add_result "$service" "$language" "FAIL" "ver log" "$duration" "$python_bin -m unittest discover -s tests -p 'test*.py'" "$log_rel" "Fallo en la ejecucion"
  fi

  append_detail "$service" "$python_bin -m unittest discover -s tests -p 'test*.py'" "$output_summary"
}

write_report() {
  {
    cat <<HTML
<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Reporte de pruebas unitarias</title>
  <style>
    :root {
      color-scheme: light;
      --bg: #f7f7fb;
      --surface: #ffffff;
      --text: #1f2937;
      --muted: #6b7280;
      --border: #d1d5db;
      --pass: #e8f8ef;
      --pass-text: #166534;
      --fail: #fdecec;
      --fail-text: #b91c1c;
      --skip: #fff7e6;
      --skip-text: #92400e;
      --shadow: 0 12px 32px rgba(15, 23, 42, 0.08);
    }
    body {
      margin: 0;
      font-family: Arial, Helvetica, sans-serif;
      background: linear-gradient(180deg, #eef2ff 0%, var(--bg) 22%);
      color: var(--text);
    }
    .wrap {
      max-width: 1280px;
      margin: 0 auto;
      padding: 32px 20px 56px;
    }
    .hero {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 20px;
      padding: 24px;
      box-shadow: var(--shadow);
      margin-bottom: 24px;
    }
    .hero h1 {
      margin: 0 0 8px;
      font-size: 28px;
    }
    .hero p {
      margin: 0;
      color: var(--muted);
    }
    .metrics {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 12px;
      margin: 20px 0 0;
    }
    .metric {
      background: #f8fafc;
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 16px;
    }
    .metric span {
      display: block;
      color: var(--muted);
      font-size: 13px;
      margin-bottom: 8px;
    }
    .metric strong {
      font-size: 28px;
    }
    .card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 20px;
      padding: 20px;
      box-shadow: var(--shadow);
      margin-bottom: 20px;
      overflow: hidden;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 14px;
    }
    th, td {
      text-align: left;
      vertical-align: top;
      border-bottom: 1px solid var(--border);
      padding: 12px 10px;
    }
    th {
      color: var(--muted);
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    tr.pass td { background: var(--pass); color: var(--pass-text); }
    tr.fail td { background: var(--fail); color: var(--fail-text); }
    tr.skip td { background: var(--skip); color: var(--skip-text); }
    code {
      background: #f3f4f6;
      padding: 2px 6px;
      border-radius: 6px;
      font-size: 12px;
    }
    pre {
      white-space: pre-wrap;
      word-break: break-word;
      background: #0f172a;
      color: #e2e8f0;
      border-radius: 14px;
      padding: 16px;
      overflow-x: auto;
    }
    .details section + section {
      margin-top: 20px;
      padding-top: 20px;
      border-top: 1px solid var(--border);
    }
    @media (max-width: 960px) {
      .metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .table-wrap { overflow-x: auto; }
      table { min-width: 1100px; }
    }
    @media (max-width: 640px) {
      .metrics { grid-template-columns: 1fr; }
      .hero h1 { font-size: 24px; }
    }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="hero">
      <h1>Reporte de pruebas unitarias</h1>
      <p>Proyecto: $(html_escape "$PROJECT_ROOT")</p>
      <div class="metrics">
        <div class="metric"><span>Total de servicios evaluados</span><strong>$TOTAL</strong></div>
        <div class="metric"><span>Pasaron</span><strong>$PASSED</strong></div>
        <div class="metric"><span>Fallaron</span><strong>$FAILED</strong></div>
        <div class="metric"><span>Omitidos</span><strong>$SKIPPED</strong></div>
      </div>
    </div>

    <div class="card">
      <h2>Resumen por microservicio</h2>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Microservicio</th>
              <th>Lenguaje</th>
              <th>Estado</th>
              <th>Pruebas</th>
              <th>Duracion</th>
              <th>Comando</th>
              <th>Nota</th>
              <th>Log</th>
            </tr>
          </thead>
          <tbody>
HTML
    printf '%s\n' "${REPORT_ROWS[@]}"
    cat <<HTML
          </tbody>
        </table>
      </div>
    </div>

    <div class="card details">
      <h2>Detalle de ejecucion</h2>
HTML
    printf '%s\n' "${REPORT_DETAILS[@]}"
    cat <<HTML
    </div>
  </div>
</body>
</html>
HTML
  } > "$REPORT_FILE"
}

echo "============================================"
echo " Pruebas unitarias locales"
echo " Reporte: $REPORT_FILE"
echo "============================================"

run_node_tests "api-gateway" "TypeScript" "$PROJECT_ROOT/src/api-gateway" "src" "api-gateway"
run_node_tests "auth-service" "TypeScript" "$PROJECT_ROOT/src/auth-service" "src" "auth-service"
run_node_tests "catalog-service" "TypeScript" "$PROJECT_ROOT/src/catalog-service" "src" "catalog_service"
run_node_tests "fx-service" "TypeScript" "$PROJECT_ROOT/src/fx-service" "src" "fx-service"
run_go_tests "history-service" "Go" "$PROJECT_ROOT/src/history-service" "history-service"
run_python_tests "rating-service" "Python" "$PROJECT_ROOT/src/rating-service" "rating-service"
run_node_tests "subscription-service" "TypeScript" "$PROJECT_ROOT/src/subscription-service" "src" "subscription-service"
run_node_tests "notification-service" "TypeScript" "$PROJECT_ROOT/src/notification-service" "src" "notification-service"
# Cliente eliminado - no se ejecutan pruebas
# run_node_tests "client" "React + Vite + TS" "$PROJECT_ROOT/src/client" "src" "client"

write_report

echo ""
echo "============================================"
echo " Resumen"
echo " Total:    $TOTAL"
echo " Pasaron:  $PASSED"
echo " Fallaron: $FAILED"
echo " Omitidos: $SKIPPED"
echo " Reporte HTML generado en: $REPORT_FILE"
echo "============================================"

if [[ $FAILED -gt 0 ]]; then
  exit 1
fi