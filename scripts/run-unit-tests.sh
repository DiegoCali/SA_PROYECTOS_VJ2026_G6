#!/usr/bin/env bash
set -u -o pipefail

# ============================================================
# run-unit-tests.sh
# Ejecuta pruebas unitarias locales por microservicio detectando
# automáticamente los servicios en src/ y genera un reporte HTML.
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
declare -A SERVICES_FOUND=()
declare -A SERVICES_HAS_TESTS=()
declare -A SERVICES_RESULTS=()
declare -A SERVICES_TEST_COUNTS=()

TOTAL=0
PASSED=0
FAILED=0
SKIPPED=0

# ============================================================
# Funciones de utilidad
# ============================================================

html_escape() {
  local text="$1"
  text="${text//&/&amp;}"
  text="${text//</&lt;}"
  text="${text//>/&gt;}"
  text="${text//\"/&quot;}"
  text="${text//\'/&#39;}"
  printf '%s' "$text"
}

detect_services() {
  local src_dir="$PROJECT_ROOT/src"
  local -a services=()
  
  if [[ ! -d "$src_dir" ]]; then
    echo "ERROR: Directorio src/ no encontrado en $PROJECT_ROOT"
    return 1
  fi
  
  for service_dir in "$src_dir"/*/; do
    if [[ -d "$service_dir" ]]; then
      local service_name
      service_name="$(basename "$service_dir")"
      
      # Excluir servicios que no deben ser evaluados (opcional)
      if [[ "$service_name" == "client" ]] || [[ "$service_name" == "protobufs" ]]; then
        continue
      fi
      
      services+=("$service_name")
    fi
  done
  
  printf '%s\n' "${services[@]}"
}

detect_language() {
  local service_dir="$1"
  
  if [[ -f "$service_dir/go.mod" ]]; then
    echo "Go"
  elif [[ -f "$service_dir/requirements.txt" ]] || [[ -f "$service_dir/setup.py" ]] || [[ -f "$service_dir/pyproject.toml" ]]; then
    echo "Python"
  elif [[ -f "$service_dir/package.json" ]]; then
    echo "Node.js"
  else
    echo "Unknown"
  fi
}

has_test_files() {
  local root_dir="$1"
  local language="$2"
  
  if [[ ! -d "$root_dir" ]]; then
    return 1
  fi
  
  case "$language" in
    "Node.js")
      find "$root_dir" -type f \( -name "*.spec.ts" -o -name "*.test.ts" -o -name "*.spec.js" -o -name "*.test.js" \) 2>/dev/null | grep -q .
      ;;
    "Go")
      find "$root_dir" -type f -name "*_test.go" 2>/dev/null | grep -q .
      ;;
    "Python")
      find "$root_dir" -type f \( -name "test*.py" -o -name "*_test.py" \) 2>/dev/null | grep -q .
      ;;
    *)
      return 1
      ;;
  esac
}

count_test_files() {
  local root_dir="$1"
  local language="$2"
  
  if [[ ! -d "$root_dir" ]]; then
    echo "0"
    return
  fi
  
  case "$language" in
    "Node.js")
      find "$root_dir" -type f \( -name "*.spec.ts" -o -name "*.test.ts" -o -name "*.spec.js" -o -name "*.test.js" \) 2>/dev/null | wc -l
      ;;
    "Go")
      find "$root_dir" -type f -name "*_test.go" 2>/dev/null | wc -l
      ;;
    "Python")
      find "$root_dir" -type f \( -name "test*.py" -o -name "*_test.py" \) 2>/dev/null | wc -l
      ;;
    *)
      echo "0"
      ;;
  esac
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

# ============================================================
# Ejecutores de tests por lenguaje
# ============================================================

run_node_tests() {
  local service="$1"
  local service_dir="$2"
  local compose_service="$3"

  TOTAL=$((TOTAL + 1))

  local runner
  runner="$(choose_node_runner "$service_dir")"
  local install_cmd
  install_cmd="$(choose_node_install_command "$service_dir")"
  local test_cmd="$runner test -- --runInBand --passWithNoTests --coverage"
  local sync_cmd=""
  
  if grep -q '"sync:proto"' "$service_dir/package.json" 2>/dev/null; then
    sync_cmd="$runner run sync:proto"
  fi

  local test_dir="$service_dir/tests"
  if [[ ! -d "$test_dir" ]]; then
    test_dir="$service_dir/test/unit"
    if [[ ! -d "$test_dir" ]]; then
      test_dir="$service_dir/src"
    fi
  fi

  local test_files_count
  test_files_count="$(count_test_files "$test_dir" "Node.js")"
  
  SERVICES_HAS_TESTS[$service]=$([ "$test_files_count" -gt 0 ] && echo "YES" || echo "NO")
  SERVICES_TEST_COUNTS[$service]=$test_files_count

  if [[ $test_files_count -eq 0 ]]; then
    SKIPPED=$((SKIPPED + 1))
    SERVICES_RESULTS[$service]="SKIPPED"
    add_result "$service" "Node.js" "SKIPPED" "0" "0" "$runner test" "-" "No se detectaron pruebas unitarias"
    append_detail "$service" "$runner test" "No se detectaron archivos .spec.ts/.test.ts"
    return
  fi

  local log_file="$LOG_DIR/${service}.log"
  local log_rel="logs/${service}.log"
  local start_ts end_ts duration exit_code output_summary

  start_ts=$(date +%s)
  (
    cd "$service_dir" && \
    $install_cmd && \
    if [[ -n "$sync_cmd" ]]; then $sync_cmd; fi && \
    $test_cmd
  ) >"$log_file" 2>&1
  exit_code=$?
  end_ts=$(date +%s)
  duration=$((end_ts - start_ts))

  output_summary=$(tail -n 30 "$log_file" 2>/dev/null || true)

  if [[ $exit_code -eq 0 ]]; then
    PASSED=$((PASSED + 1))
    SERVICES_RESULTS[$service]="PASS"
    add_result "$service" "Node.js" "PASS" "$test_files_count" "$duration" "$test_cmd" "$log_rel" "Suite completada"
  else
    FAILED=$((FAILED + 1))
    FAILED_SERVICES+=("$service")
    SERVICES_RESULTS[$service]="FAIL"
    add_result "$service" "Node.js" "FAIL" "$test_files_count" "$duration" "$test_cmd" "$log_rel" "Fallo en la ejecucion"
  fi

  append_detail "$service" "$test_cmd" "$output_summary"
}

run_go_tests() {
  local service="$1"
  local service_dir="$2"
  local compose_service="$3"

  TOTAL=$((TOTAL + 1))

  local test_files_count
  test_files_count="$(count_test_files "$service_dir" "Go")"
  
  SERVICES_HAS_TESTS[$service]=$([ "$test_files_count" -gt 0 ] && echo "YES" || echo "NO")
  SERVICES_TEST_COUNTS[$service]=$test_files_count

  if [[ $test_files_count -eq 0 ]]; then
    SKIPPED=$((SKIPPED + 1))
    SERVICES_RESULTS[$service]="SKIPPED"
    add_result "$service" "Go" "SKIPPED" "0" "0" "go test ./..." "-" "No se detectaron pruebas unitarias"
    append_detail "$service" "go test ./..." "No se detectaron archivos *_test.go"
    return
  fi

  local log_file="$LOG_DIR/${service}.log"
  local log_rel="logs/${service}.log"
  local start_ts end_ts duration exit_code output_summary

  start_ts=$(date +%s)
  (
    cd "$service_dir" && \
    go mod download && \
    go test -cover ./...
  ) >"$log_file" 2>&1
  exit_code=$?
  end_ts=$(date +%s)
  duration=$((end_ts - start_ts))

  output_summary=$(tail -n 30 "$log_file" 2>/dev/null || true)

  if [[ $exit_code -eq 0 ]]; then
    PASSED=$((PASSED + 1))
    SERVICES_RESULTS[$service]="PASS"
    add_result "$service" "Go" "PASS" "$test_files_count" "$duration" "go test -cover ./..." "$log_rel" "Suite completada"
  else
    FAILED=$((FAILED + 1))
    FAILED_SERVICES+=("$service")
    SERVICES_RESULTS[$service]="FAIL"
    add_result "$service" "Go" "FAIL" "$test_files_count" "$duration" "go test -cover ./..." "$log_rel" "Fallo en la ejecucion"
  fi

  append_detail "$service" "go test -cover ./..." "$output_summary"
}

run_python_tests() {
  local service="$1"
  local service_dir="$2"
  local compose_service="$3"

  TOTAL=$((TOTAL + 1))

  local python_bin="python"
  if command -v python3 >/dev/null 2>&1; then
    python_bin="python3"
  fi

  local test_files_count
  test_files_count="$(count_test_files "$service_dir" "Python")"
  
  SERVICES_HAS_TESTS[$service]=$([ "$test_files_count" -gt 0 ] && echo "YES" || echo "NO")
  SERVICES_TEST_COUNTS[$service]=$test_files_count

  if [[ $test_files_count -eq 0 ]]; then
    SKIPPED=$((SKIPPED + 1))
    SERVICES_RESULTS[$service]="SKIPPED"
    add_result "$service" "Python" "SKIPPED" "0" "0" "$python_bin -m pytest" "-" "No se detectaron pruebas unitarias"
    append_detail "$service" "$python_bin -m pytest" "No se detectaron archivos test_*.py"
    return
  fi

  local log_file="$LOG_DIR/${service}.log"
  local log_rel="logs/${service}.log"
  local start_ts end_ts duration exit_code output_summary

  start_ts=$(date +%s)
  (
    cd "$service_dir" && \
    if [[ -f "requirements.txt" ]]; then
      $python_bin -m pip install --no-cache-dir -r requirements.txt
    fi && \
    $python_bin -m pytest --cov=. -v
  ) >"$log_file" 2>&1
  exit_code=$?
  end_ts=$(date +%s)
  duration=$((end_ts - start_ts))

  output_summary=$(tail -n 30 "$log_file" 2>/dev/null || true)

  if [[ $exit_code -eq 0 ]]; then
    PASSED=$((PASSED + 1))
    SERVICES_RESULTS[$service]="PASS"
    add_result "$service" "Python" "PASS" "$test_files_count" "$duration" "$python_bin -m pytest --cov=." "$log_rel" "Suite completada"
  else
    FAILED=$((FAILED + 1))
    FAILED_SERVICES+=("$service")
    SERVICES_RESULTS[$service]="FAIL"
    add_result "$service" "Python" "FAIL" "$test_files_count" "$duration" "$python_bin -m pytest --cov=." "$log_rel" "Fallo en la ejecucion"
  fi

  append_detail "$service" "$python_bin -m pytest --cov=." "$output_summary"
}

# ============================================================
# Generadores de reporte HTML
# ============================================================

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

  REPORT_ROWS+=("<tr class=\"$row_class\"><td>$(html_escape "$service")</td><td>$(html_escape "$language")</td><td>$(html_escape "$status")</td><td>$tests</td><td>${duration}s</td><td><code>$(html_escape "$command")</code></td><td>$(html_escape "$note")</td><td>$(html_escape "$log_rel")</td></tr>")
}

append_detail() {
  local service="$1"
  local command="$2"
  local output_summary="$3"

  REPORT_DETAILS+=("<section><h2>$(html_escape "$service")</h2><p><strong>Comando:</strong> <code>$(html_escape "$command")</code></p><p><strong>Salida reciente:</strong></p><pre>$(html_escape "$output_summary")</pre></section>")
}

write_report() {
  local timestamp
  timestamp=$(date -u +"%Y-%m-%dT%H:%M:%SZ")
  
  local total_services=$TOTAL
  local services_with_tests=$((PASSED + FAILED))
  local coverage_percentage=0
  local pass_percentage=0
  local min_services_with_tests=0
  
  if [[ $total_services -gt 0 ]]; then
    coverage_percentage=$(awk "BEGIN {printf \"%.1f\", ($services_with_tests / $total_services) * 100}")
    if [[ $services_with_tests -gt 0 ]]; then
      pass_percentage=$(awk "BEGIN {printf \"%.1f\", ($PASSED / $services_with_tests) * 100}")
    fi
    min_services_with_tests=$(awk "BEGIN {printf \"%d\", ($total_services * 0.75 + 0.999999)}")
  fi
  
  local validation_passed="true"
  if [[ $services_with_tests -lt $min_services_with_tests ]] || [[ $FAILED -gt 0 ]]; then
    validation_passed="false"
  fi

  {
    cat <<HTML
<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Reporte de pruebas unitarias - FilmStars</title>
  <style>
    :root {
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
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      padding: 2rem;
      min-height: 100vh;
    }
    .container {
      max-width: 1400px;
      margin: 0 auto;
      background: white;
      border-radius: 12px;
      box-shadow: 0 20px 60px rgba(0,0,0,0.3);
      overflow: hidden;
    }
    .header {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      padding: 2rem;
      text-align: center;
    }
    .header h1 { font-size: 2rem; margin-bottom: 0.5rem; }
    .header .timestamp { opacity: 0.9; font-size: 0.9rem; }
    .summary {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 1.5rem;
      padding: 2rem;
      background: #f8f9fa;
    }
    .summary-card {
      background: white;
      padding: 1.5rem;
      border-radius: 8px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.1);
      text-align: center;
    }
    .summary-card .label { font-size: 0.9rem; color: #6c757d; margin-bottom: 0.5rem; }
    .summary-card .value { font-size: 2rem; font-weight: bold; color: #343a40; }
    .summary-card .subtext { font-size: 0.85rem; color: #6c757d; margin-top: 0.25rem; }
    .summary-card.pass { border-left: 4px solid #28a745; }
    .summary-card.fail { border-left: 4px solid #dc3545; }
    .summary-card.warning { border-left: 4px solid #ffc107; }
    .card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 20px;
      padding: 20px;
      box-shadow: var(--shadow);
      margin: 20px;
      overflow: hidden;
    }
    .card h2 { margin-bottom: 1rem; color: #343a40; }
    .table-wrap { overflow-x: auto; }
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
      background: #343a40;
      color: white;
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
      font-size: 12px;
    }
    .details section + section {
      margin-top: 20px;
      padding-top: 20px;
      border-top: 1px solid var(--border);
    }
    .validation {
      padding: 2rem;
      background: #f8f9fa;
      text-align: center;
      border-top: 1px solid var(--border);
    }
    .validation-badge {
      display: inline-block;
      padding: 1rem 2rem;
      border-radius: 8px;
      font-size: 1.25rem;
      font-weight: bold;
    }
    .validation-badge.pass { background: #d4edda; color: #155724; }
    .validation-badge.fail { background: #f8d7da; color: #721c24; }
    @media (max-width: 960px) {
      .summary { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      table { min-width: 900px; }
    }
    @media (max-width: 640px) {
      .summary { grid-template-columns: 1fr; }
      .header h1 { font-size: 24px; }
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Reporte de pruebas unitarias - FilmStars</h1>
      <div class="timestamp">Generado: $timestamp</div>
    </div>
    
    <div class="summary">
      <div class="summary-card">
        <div class="label">Total Servicios</div>
        <div class="value">$total_services</div>
      </div>
      <div class="summary-card $(if [ "$services_with_tests" -ge "$min_services_with_tests" ]; then echo "pass"; else echo "fail"; fi)">
        <div class="label">Servicios con Tests</div>
        <div class="value">$services_with_tests/$total_services</div>
        <div class="subtext">${coverage_percentage}% (mínimo ${min_services_with_tests})</div>
      </div>
      <div class="summary-card $(if [ "$FAILED" -eq 0 ]; then echo "pass"; else echo "fail"; fi)">
        <div class="label">Tests Pasados</div>
        <div class="value">$PASSED/$services_with_tests</div>
        <div class="subtext">${pass_percentage}%</div>
      </div>
      <div class="summary-card warning">
        <div class="label">Fallaron / Omitidos</div>
        <div class="value">$FAILED / $SKIPPED</div>
      </div>
    </div>

    <div class="card">
      <h2>Resultados por microservicio</h2>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Microservicio</th>
              <th>Lenguaje</th>
              <th>Estado</th>
              <th>Tests</th>
              <th>Duración</th>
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
      <h2>Detalle de ejecución</h2>
HTML
    printf '%s\n' "${REPORT_DETAILS[@]}"
    cat <<HTML
    </div>
    
    <div class="validation">
      <div class="validation-badge $(if [ "$validation_passed" = "true" ]; then echo "pass"; else echo "fail"; fi)">
HTML
    if [ "$validation_passed" = "true" ]; then
      echo "✓ VALIDACIÓN EXITOSA" >> "$REPORT_FILE"
    else
      echo "✗ VALIDACIÓN FALLIDA" >> "$REPORT_FILE"
    fi

    cat <<HTML
      </div>
    </div>
  </div>
</body>
</html>
HTML
  } > "$REPORT_FILE"
}

# ============================================================
# Main
# ============================================================

echo "============================================"
echo " Pruebas unitarias locales - FilmStars"
echo " Reporte: $REPORT_FILE"
echo "============================================"
echo ""

# Detectar servicios automáticamente
SERVICES=($(detect_services))

if [ ${#SERVICES[@]} -eq 0 ]; then
  echo "ERROR: No se detectaron servicios en src/"
  exit 1
fi

echo "Servicios detectados: ${#SERVICES[@]}"
echo ""

for service in "${SERVICES[@]}"; do
  service_dir="$PROJECT_ROOT/src/$service"
  
  echo "==> $service"
  
  if [ ! -d "$service_dir" ]; then
    echo "   [SKIP] Directorio no encontrado"
    TOTAL=$((TOTAL + 1))
    SKIPPED=$((SKIPPED + 1))
    SERVICES_RESULTS[$service]="SKIPPED"
    add_result "$service" "Unknown" "SKIPPED" "0" "0" "-" "-" "Directorio no encontrado"
    continue
  fi
  
  language=$(detect_language "$service_dir")
  echo "   Lenguaje: $language"
  
  case "$language" in
    "Node.js")
      run_node_tests "$service" "$service_dir" "$service"
      ;;
    "Go")
      run_go_tests "$service" "$service_dir" "$service"
      ;;
    "Python")
      run_python_tests "$service" "$service_dir" "$service"
      ;;
    *)
      echo "   [SKIP] Lenguaje no reconocido: $language"
      TOTAL=$((TOTAL + 1))
      SKIPPED=$((SKIPPED + 1))
      SERVICES_RESULTS[$service]="SKIPPED"
      add_result "$service" "$language" "SKIPPED" "0" "0" "-" "-" "Lenguaje no reconocido"
      ;;
  esac
  
  echo ""
done

write_report

echo ""
echo "============================================"
echo " Resumen"
echo " Total servicios:     $TOTAL"
echo " Con pruebas:         $((PASSED + FAILED))"
echo " Pasaron:             $PASSED"
echo " Fallaron:            $FAILED"
echo " Omitidos:            $SKIPPED"
echo " Reporte HTML:        $REPORT_FILE"
echo "============================================"

if [[ $FAILED -gt 0 ]]; then
  exit 1
fi

exit 0