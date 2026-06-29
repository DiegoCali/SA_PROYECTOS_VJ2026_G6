# Locust load tests

Run scripted load against a Quetxal TV deployment and produce an HTML
report under `reports/load/load-report.html`.

## Run

```bash
# Default: 100 users, 10 spawn/s, 3 minutes against the local stack
make load-test

# Against a remote deployment
make load-test TARGET=https://quetxal.1.2.3.4.nip.io USERS=50

# Or directly
tests/load/run.sh https://quetxal.1.2.3.4.nip.io 100 10 3m
```

## Configuration

- `TARGET` — base URL of the API gateway (default `http://localhost:3000`).
- `USERS` — total concurrent users (default `100`).
- `SPAWN_RATE` — users spawned per second (default `10`).
- `RUN_TIME` — test duration, Locust format like `3m`, `30s` (default `3m`).

## Output

- `reports/load/load-report.html` — full HTML report.
- `reports/load/load_stats.csv` — per-request stats.
- `reports/load/load_failures.csv` — failure breakdown.
- `reports/load/load_exceptions.csv` — non-HTTP exceptions.
- `reports/load/load_stats_history.csv` — per-second snapshots.

## Profile

`QuetxalUser` (in `locustfile.py`) mixes:

- browse catalog (×5)
- view genres (×3)
- FX rate / convert (×2 each)
- list subscription plans (×2)
- rate content (×1, auth)
- list recent history (×1, auth)

New users self-register on first iteration, log in, and select their
first profile. `LOAD_TEST_EMAIL` and `LOAD_TEST_PASSWORD` can be
provided externally to skip the auto-registration path.

## Resultados (Reportes):

### Estadisticas de las peticiones HTTP
![HTTP Requests Stats](./imgs/report-1.png)

### Tiempo de respuesta de las peticiones HTTP
![HTTP Requests Response Time](./imgs/report-2.png)

### Charts
![Charts](./imgs/report-3.png)

### Ratio final
![Final Ratio](./imgs/report-4.png)