# Smoke tests

End-to-end tests that verify the Quetxal TV platform is alive after a
deploy. They hit the API gateway and the static client via HTTP.

## Run locally

```bash
# Default target: http://localhost:3000 (api-gateway) and http://localhost:80 (client)
make smoke

# Against a remote deployment
SMOKE_BASE_URL=https://quetxal.1.2.3.4.nip.io \
SMOKE_CLIENT_URL=https://quetxal.1.2.3.4.nip.io \
make smoke
```

Outputs `reports/smoke/smoke-report.html` and `reports/smoke/junit.xml`.

## Configuration

- `SMOKE_BASE_URL` — gateway URL (default `http://localhost:3000`).
- `SMOKE_CLIENT_URL` — static client URL (default `http://localhost:80`).
- `SMOKE_HEALTH_TIMEOUT` — per-request health timeout in seconds (default `5`).
- `SMOKE_REQUEST_TIMEOUT` — per-request normal timeout in seconds (default `10`).
