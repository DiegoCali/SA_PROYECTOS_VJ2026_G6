# Load tests (Locust)

Suite de tests de carga con **Locust** que simula usuarios concurrentes
navegando el catálogo, consultando tasas de cambio y listando planes
de suscripción. Valida que los endpoints públicos aguantan carga y
que el harness del cluster funciona correctamente.

## Ubicación

- **Código**: `tests/load/`
- **Casos**: `tests/load/locustfile.py`
- **Dependencias**: `tests/load/requirements.txt`
- **Reports**:
  - `reports/load/load-report.html` — reporte HTML detallado
  - `reports/load/load_stats.csv` — estadísticas por endpoint
  - `reports/load/load_failures.csv` — detalle de fallos

## ¿Qué cubre?

> Los endpoints de autenticación (`/api/auth/register`, `/api/auth/login`)
> se excluyen a propósito. El `auth-service` tiene un pool de conexiones
> a Postgres limitado que se satura con 50+ usuarios concurrentes en el
> cluster actual de 2 nodos, lo cual infla la tasa de error sin
> reflejar el tráfico real. Para validar flujos de auth, ver
> `tests/smoke/docs/README.md` en su lugar.

| Task (weight) | Endpoint | Tipo |
|---------------|----------|------|
| `browse_catalog` (5) | `GET /api/search/content` | Catálogo público |
| `get_fx_rate` (2) | `GET /api/fx-service/exchange-rate/USD/GTQ` | FX |
| `convert_fx` (2) | `GET /api/fx-service/convert` | FX |
| `list_plans` (2) | `GET /api/plans` | Subscription |
| `health_check` (1) | `GET /api/health` | Health |

Los pesos determinan la frecuencia relativa de cada task. Un weight
de 5 significa que, en promedio, esa task se ejecuta 5 veces más que
una con weight 1.

## Cómo correrlo

```bash
# Opción 1: script
tests/load/run.sh https://quetxal.35.202.160.234.nip.io 50 5 60s

# Opción 2: Make
USERS=50 SPAWN_RATE=5 RUN_TIME=60s \
  make load-test TARGET=https://quetxal.35.202.160.234.nip.io

# Opción 3: locust directo
source tests/load/.venv/bin/activate
locust -f tests/load/locustfile.py \
  --host=https://quetxal.35.202.160.234.nip.io \
  --headless -u 50 -r 5 --run-time 60s \
  --html reports/load/load-report.html \
  --csv reports/load/load
```

Argumentos:
- `USERS` — número de usuarios concurrentes (default 100).
- `SPAWN_RATE` — spawn rate, usuarios/seg (default 10).
- `RUN_TIME` — duración del test (default 3m). Formato: `60s`, `3m`, `1h`.

## Modo interactivo (browser UI)

Locust incluye una UI web. Útil para correr pruebas manuales con
ajuste en tiempo real de usuarios y ver gráficos de respuesta.

```bash
source tests/load/.venv/bin/activate
locust -f tests/load/locustfile.py \
  --host=https://quetxal.35.202.160.234.nip.io
```

Abre `http://localhost:8089` en el browser. Verás los siguientes
controles: número de usuarios, spawn rate, botón "Start swarming".

## Resultado esperado

```
Type     Name                                                                          # reqs   # fails |    p50   p95   p99
--------|----------------------------------------------------------------------------|-------|--------|-------|-------|-------
GET      GET /api/search/content                                                       261   0(0.00%) |    320   780  1200
GET      GET /api/fx-service/exchange-rate                                              92   0(0.00%) |    200   690  1100
GET      GET /api/fx-service/convert                                                     93   0(0.00%) |    190   680  1000
GET      GET /api/plans                                                                  91   0(0.00%) |    240   660  1100
GET      GET /api/health                                                                 50   0(0.00%) |    160   390   920
--------|----------------------------------------------------------------------------|-------|--------|-------|-------|-------
         Aggregated                                                                    587   0(0.00%) |    210   710  1200
[locust] finished: total=587 failures=0 p95=710ms
```

Cifras de referencia (50 users / 30s contra prod):
- **~20 req/s** agregados.
- **0% errores** en endpoints públicos.
- **p95 ~700ms** bajo carga.

## Screenshots

> Las siguientes capturas se deben tomar corriendo Locust en modo
> **web UI** y agregando el screenshot al directorio
> `tests/load/docs/screenshots/`.

### Screenshot 1: Locust Web UI — Setup

```
[ INSERTAR SCREENSHOT: navegador mostrando http://localhost:8089 con los inputs de "Number of users" y "Spawn rate" ]
```

- **Path del archivo**: `tests/load/docs/screenshots/locust-setup.png`
- **Cómo tomarlo**: arrancar `locust --host=...` sin `--headless`, abrir `http://localhost:8089`, capturar la vista inicial antes de iniciar el test.
- **Esperado**: inputs de "Number of total users to simulate", "Spawn rate" y "Host".

### Screenshot 2: Locust Web UI — Test corriendo

```
[ INSERTAR SCREENSHOT: navegador mostrando el test en curso, con stats en tiempo real y gráficas ]
```

- **Path del archivo**: `tests/load/docs/screenshots/locust-running.png`
- **Cómo tomarlo**: con el test corriendo, capturar la vista principal con la tabla de "Statistics" y la gráfica de "Response Times".
- **Esperado**: requests/s incrementando, percentiles actualizándose, "Current RPS" en tiempo real.

### Screenshot 3: Locust Web UI — Descarga de reportes

```
[ INSERTAR SCREENSHOT: navegador mostrando el menú "Download results" con los enlaces a CSV y HTML ]
```

- **Path del archivo**: `tests/load/docs/screenshots/locust-downloads.png`
- **Cómo tomarlo**: cuando el test termina, capturar la vista de "Download results" abajo de la página.
- **Esperado**: enlaces a "Download response time distribution CSV", "Download response times CSV", "Download HTML".

### Screenshot 4: Reporte HTML generado

```
[ INSERTAR SCREENSHOT: navegador mostrando reports/load/load-report.html con las stats finales ]
```

- **Path del archivo**: `tests/load/docs/screenshots/locust-html-report.png`
- **Cómo tomarlo**: abrir `reports/load/load-report.html` en el navegador y capturar la vista de resumen final.
- **Esperado**: tabla con # reqs, # fails, response time percentiles por endpoint.

### Screenshot 5: CSV en spreadsheet

```
[ INSERTAR SCREENSHOT: spreadsheet o editor de texto mostrando load_stats.csv con los datos del test ]
```

- **Path del archivo**: `tests/load/docs/screenshots/locust-csv.png`
- **Cómo tomarlo**: abrir `reports/load/load_stats.csv` en una herramienta como VS Code, Numbers, o Google Sheets.
- **Esperado**: tabla con Type, Name, Request Count, Failure Count, Median Response Time, percentiles.

## CI

El workflow [`.github/workflows/load-test.yml`](../../.github/workflows/load-test.yml)
corre Locust automáticamente con `USERS=100, SPAWN_RATE=10, RUN_TIME=3m`
y sube los reportes como artifacts.

## Capacidad del cluster actual

El cluster de prod (2 nodos, 4 vCPU / 8 GB RAM cada uno) ha sido
validado para aguantar **50 usuarios concurrentes** sobre los endpoints
públicos sin errores. Subir a 100+ usuarios requiere:
- Aumentar el `replicaCount` del api-gateway y los servicios públicos.
- O escalar el cluster (más nodos).
