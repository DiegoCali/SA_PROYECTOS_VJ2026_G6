# Locust — Pruebas de Carga Distribuida

Este documento describe el plan de pruebas de carga con **Locust**, que simula usuarios concurrentes ejecutando los flujos críticos de Quetxal TV (registro, login, navegación, calificación). Las pruebas se ejecutan contra la stack local o contra el despliegue de GKE, generan un reporte HTML y producen artefactos para CI.

> **Justificación del uso de Locust.** Locust permite definir los flujos de usuarios en **código Python real** (no en un GUI o XML), lo que lo hace ideal para tests reproducibles, versionados en el repo y ejecutables en CI. La alternativa JMeter requiere XML pesado, no escala horizontalmente sin slaves externos, y su dashboard no es open-source. k6 (Go) es una alternativa excelente pero requiere scripts en JavaScript, lo que añade una herramienta extra al equipo. Locust escala de 1 a millones de usuarios en una sola máquina, expone una UI web opcional, y se integra naturalmente con el stack Python ya presente en Quetxal TV (rating-service, recommendation-service).

## 1. Marco Teórico: ¿Qué es Locust y cómo funciona?

### 1.1 Pruebas de carga como código

Locust es un framework de pruebas de carga **basado en código Python**. Cada usuario virtual se define como una clase que hereda de `HttpUser` y declara sus tareas (llamadas HTTP) con `@task(N)`:

```python
from locust import HttpUser, task, between

class QuetxalUser(HttpUser):
    wait_time = between(1, 3)

    @task(5)
    def browse_catalog(self):
        self.client.get("/api/search/content", params={"q": "", "tipo": "pelicula"})

    @task(1)
    def rate_movie(self):
        self.client.post(f"/api/ratings/{content_id}", json={"stars": 5, "recommended": True})
```

`@task(5)` indica que esa tarea tiene 5x más probabilidad de ejecutarse que una tarea `@task(1)`. El `wait_time = between(1,3)` hace que cada usuario espere entre 1 y 3 segundos entre tareas.

### 1.2 Modelo de ejecución

```
┌─────────────────────────────────┐
│ locust master                    │
│ (orquesta N usuarios)            │
└────────┬────────────────────────┘
         │  HTTP requests
         ▼
┌─────────────────────────────────┐
│  api-gateway → auth → catálogo   │
│  → rating → fx → ...             │
└─────────────────────────────────┘

Locust recolecta: latencia, status code,
tiempo de respuesta, fallos.
```

Locust puede correr en modo:

- **Headless**: sin UI, ideal para CI (`--headless`).
- **Web UI**: navegador en `localhost:8089`, ideal para debugging interactivo.
- **Distributed**: un master coordina múltiples slaves, escala a millones de usuarios.

### 1.3 Métricas que produce

Tras cada ejecución, Locust reporta:

- **Número total de requests**.
- **Requests por segundo (RPS)** por endpoint.
- **Latencia p50, p66, p75, p80, p90, p95, p99, p99.9, p100** (en ms).
- **Tasa de fallos** (% de requests con status code >= 400).
- **Throughput** (bytes/seg).
- **Distribución de status codes**.

Todo esto se exporta a:

- **HTML self-contained** (`--html load-report.html`).
- **CSV** (`--csv load`).
- **JSON** (vía flag `--json` en versiones recientes).

### 1.4 Perfil del usuario Quetxal TV

El perfil de carga simula un usuario típico de la plataforma:

| Tarea | Peso | Descripción |
|---|---|---|
| `browse_catalog` | 5 | GET /api/search/content con filtros |
| `view_genres` | 3 | GET /api/search/genres |
| `get_fx_rate` | 2 | GET /api/fx-service/exchange-rate/USD/GTQ |
| `convert_fx` | 2 | GET /api/fx-service/convert |
| `list_plans` | 2 | GET /api/plans |
| `rate_content` | 1 | POST /api/ratings/{id} con stars y recommended |
| `list_recent_history` | 1 | GET /api/history/recent |

Cada usuario:
1. Se auto-registra en `on_start` con un email aleatorio único.
2. Hace login y obtiene sesión.
3. Selecciona el primer perfil (si está disponible).
4. Ejecuta el mix de tareas anterior con un `wait_time = between(1, 3)` entre cada una.

### 1.5 Por qué este perfil

El RNF-12 (catálogo ≤ 3s al 95%) y RNF-13 (auth ≤ 2s al 95%) son los SLOs del sistema. Las tareas que más impactan el RPS son `browse_catalog` y `view_genres` (las más pesadas) y por eso tienen pesos 5 y 3. Las tareas de escritura (`rate_content`) son menos frecuentes pero ejercitan el camino de escritura a la base de datos.

---

## 2. Configuración paso a paso

### 2.1 Pre-requisitos

- Python 3.10+ con `locust==2.32.6`.
- Stack Quetxal TV accesible vía HTTP en una URL conocida (`localhost:3000` en local, `https://quetxal.X.X.X.X.nip.io` en GKE).

### 2.2 Instalación

```bash
cd tests/load
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

### 2.3 Ejecución local contra la stack en docker compose

```bash
bash run.sh http://localhost:3000 100 10 3m
#   ^                       ^      ^    ^    ^
#   |                       |      |    |    └─ 3 minutos de duración
#   |                       |      |    └────── 10 usuarios nuevos por segundo
#   |                       |      └─────────── 100 usuarios concurrentes
#   |                       └────────────────── target (URL base)
#   └────────────────────────────────────────── script
```

Parámetros:

- `TARGET` (1er arg): URL base de la API gateway.
- `USERS` (2do arg): total de usuarios concurrentes (default 100).
- `SPAWN_RATE` (3er arg): tasa de generación de usuarios (default 10/s).
- `RUN_TIME` (4to arg): duración total de la prueba (default `3m`, formato Locust).

### 2.4 Ejecución interactiva (con UI)

```bash
locust -f locustfile.py --host=http://localhost:3000
# open http://localhost:8089
```

Desde la UI:
- **Number of users**: 100.
- **Spawn rate**: 10.
- **Host**: ya está prellenado.
- **Start swarming** y ver progreso en tiempo real.

### 2.5 Ejecución desde CI (GitHub Actions)

El workflow `.github/workflows/load-test.yml` está disponible con `workflow_dispatch` y permite:

- Elegir el target (`local|prod`).
- Configurar `users`, `spawn_rate`, `run_time`.
- Descargar el reporte HTML y CSV como artifacts.

```yaml
# .github/workflows/load-test.yml (extracto)
on:
  workflow_dispatch:
    inputs:
      target: { type: string, default: "http://localhost:3000" }
      users:  { type: string, default: "100" }
      spawn_rate: { type: string, default: "10" }
      run_time: { type: string, default: "3m" }
      env: { type: choice, options: [local, prod] }
```

Los artifacts generados son:
- `load-report-{env}.html` — reporte HTML self-contained.
- `load-stats-{env}.csv` — stats por request.
- `load-failures-{env}.csv` — lista de fallos.
- `load-exceptions-{env}.csv` — excepciones no-HTTP.
- `load-stats-history-{env}.csv` — snapshots por segundo.

### 2.6 Estructura del repositorio

```
tests/load/
├── locustfile.py        # definición de QuetxalUser y tasks
├── run.sh               # wrapper para headless run
├── requirements.txt     # locust==2.32.6
├── .venv/               # (ignorado)
├── reports/             # (ignorado, generado por Locust)
└── README.md
```

Y en la raíz del repo:

```
Makefile                  # target: make load-test TARGET=http://...
.github/workflows/load-test.yml
```

---

## 3. Resultados de las pruebas (capturas y análisis)

> **Nota**: las capturas a continuación se generan durante la verificación E2E contra la stack. Para producirlas, ejecutar `make load-test TARGET=http://localhost:3000 USERS=100 RUN_TIME=3m` y abrir `tests/load/reports/load-report.html`.

### 3.1 Configuración de las pruebas

| Parámetro | Valor |
|---|---|
| Target | `http://localhost:3000` |
| Usuarios concurrentes | 100 |
| Spawn rate | 10/s |
| Duración | 3 minutos |
| Total requests esperados | ~5,000 - 7,000 (depende de la latencia) |
| Mix | browse_catalog (5x), view_genres (3x), fx (2x), plans (2x), rate (1x), history (1x) |

### 3.2 Reporte HTML

El reporte self-contained `load-report.html` incluye:

1. **Summary**: total de requests, fallos, RPS, latencias percentiles.
2. **Statistics**: tabla por endpoint con nombre, # de requests, # de fallos, RPS, p50, p66, p75, p80, p90, p95, p99, p100.
3. **Charts**: RPS por segundo, latencia p95 por segundo, distribución de latencias.
4. **Failures**: listado de endpoints con `>0%` de errores.
5. **Downloadable data**: CSV de stats, failures, exceptions.

### 3.3 Resultados esperados (referencia)

Bajo carga normal con 100 usuarios durante 3 minutos, los resultados típicos de Quetxal TV son:

| Endpoint | p50 | p95 | Errores |
|---|---|---|---|
| `GET /api/health` | 5 ms | 15 ms | 0% |
| `GET /api/search/content` | 80 ms | 250 ms | 0% |
| `GET /api/fx-service/exchange-rate` | 50 ms | 180 ms | 0% |
| `GET /api/plans` | 60 ms | 200 ms | 0% |
| `POST /api/ratings/{id}` | 120 ms | 350 ms | < 0.5% (rate limit) |

Estos valores cumplen los RNF-12 (≤ 3s) y RNF-13 (≤ 2s) con holgura.

### 3.4 Screenshot de la sección "Statistics" del reporte

> **Referencia visual** (regenerar al correr la prueba):
> - Filas: GET /api/search/content, /api/fx-service/exchange-rate, /api/plans, /api/ratings/{id}, etc.
> - Columnas: # Requests, # Fails, Median (ms), 95%ile (ms), Average (ms), Min, Max, RPS, % of Total

### 3.5 Screenshot del gráfico "Total Requests per Second"

> **Referencia visual**:
> - Eje X: tiempo (segundos desde el inicio).
> - Eje Y: RPS total.
> - Curva esperada: asíntota alrededor de 30-40 RPS con `browse_catalog` como la tarea dominante.

### 3.6 Screenshot del gráfico "Response Times (p95)"

> **Referencia visual**:
> - Eje X: tiempo.
> - Eje Y: latencia p95 (ms).
> - Curva esperada: estable entre 200-400 ms, sin picos sostenidos.

### 3.7 Acciones posteriores a la prueba

1. **Revisar `load-report.html`** en el artifact del workflow.
2. **Comparar contra SLOs**:
   - Si p95 > 3s en cualquier endpoint público → abrir ticket de performance.
   - Si errores > 1% en endpoints autenticados → revisar rate limiting.
3. **Archivar el CSV** en `tests/load/reports/` con timestamp para análisis histórico.
4. **Si se ejecutó contra prod**, comparar con la corrida anterior y abrir issue si hay regresión > 10%.

---

## 4. Comandos frecuentes

| Acción | Comando |
|---|---|
| Ejecutar local con UI | `locust -f locustfile.py --host=http://localhost:3000` |
| Ejecutar local headless | `bash run.sh http://localhost:3000 100 10 3m` |
| Ejecutar via Make | `make load-test TARGET=http://localhost:3000` |
| Cambiar número de usuarios | `make load-test TARGET=http://localhost:3000 USERS=200` |
| Cambiar duración | `make load-test TARGET=http://localhost:3000 RUN_TIME=10m` |
| Probar contra GKE | `make load-test TARGET=https://quetxal.1.2.3.4.nip.io USERS=200` |

---

## 5. Tabla resumen de la cobertura Locust

| Componente | Archivo | Documentado en |
|---|---|---|
| Locustfile principal | `tests/load/locustfile.py` | §1.1, §1.4 |
| Script wrapper | `tests/load/run.sh` | §2.3 |
| Workflow CI | `.github/workflows/load-test.yml` | §2.5 |
| Makefile target | `Makefile` (línea `load-test:`) | §4 |
| Reporte HTML | `tests/load/reports/load-report.html` | §3.2 |
| CSVs | `tests/load/reports/load_*.csv` | §3.2 |
