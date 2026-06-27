# Prometheus + Grafana — Local development

This stack provides a local Prometheus + Grafana setup that scrapes
the Quetxal TV services running via `docker-compose.local.yml`. It
mirrors the production monitoring chart (in
`deployment/kubernetes/charts/monitoring/`) and serves as a fast
feedback loop for changes to the per-service `/metrics` endpoints.

## Start

```bash
cd infra/observability/monitoring
docker compose up -d
```

This brings up:

- **Prometheus** on http://localhost:9090
- **Grafana** on http://localhost:3001 (admin / quetxal-admin)

The compose file attaches to the same Docker network as the
application stack (`sa_proyectos_vj2026_g6_default`), so the
`api-gateway:3000`, `auth-service:3000`, `fx-service:3001`, etc.
hostnames resolve without further configuration.

## Stop

```bash
cd infra/observability/monitoring
docker compose down
```

Data volumes (`prometheus-data`, `grafana-data`) are kept on disk for
follow-up debugging. Add `-v` to drop them as well.

## Scrape targets

`prometheus.yml` scrapes:

- `api-gateway:3000/api/metrics` (Nest global prefix)
- `auth-service:3000/metrics`
- `fx-service:3001/metrics`
- `subscription-service:3002/metrics`
- `catalog-service:3003/metrics`
- `notification-service:3004/metrics`
- `rating-service:3005/metrics`
- `watch-party-service:3005/metrics`
- `history-service:3007/metrics`
- `localhost:9090/metrics` (Prometheus self-scrape)

Verify with:

```bash
curl -s http://localhost:9090/api/v1/targets \
  | python3 -c "import json,sys; d=json.load(sys.stdin); \
      [print(t['labels'].get('job'), t['health']) for t in d['data']['activeTargets']]"
```

A healthy stack reports every target as `up`.

## What's in the dashboards

A single starter dashboard is auto-provisioned into Grafana:
**Quetxal - Platform Overview (Local)** with these panels:

| Panel | Query |
|---|---|
| Service Health | `up{job="quetxal-services"}` |
| CPU per service | `rate(process_cpu_seconds_total[1m])` |
| Memory (RSS) | `process_resident_memory_bytes` |
| Event loop lag | `nodejs_eventloop_lag_seconds` (Node services) |
| Active handles | `nodejs_active_handles` (Node services) |

Add more dashboards by dropping JSON files into
`grafana-provisioning/dashboards/` and re-running `docker compose up -d`.

## Network topology

```
docker-compose.local.yml   sa_proyectos_vj2026_g6_default
┌──────────────────────────┐
│  quetxal-api-gateway      │ ── 3000
│  quetxal-auth-service     │ ── 3000
│  quetxal-fx-service       │ ── 3001
│  quetxal-subscription-... │ ── 3002
│  quetxal-catalog-service  │ ── 3003
│  quetxal-notification-... │ ── 3004
│  quetxal-rating-service   │ ── 3005
│  quetxal-watch-party-...  │ ── 3005
│  quetxal-history-service  │ ── 3007
└──────────────────────────┘
            ▲
            │  http
            │
┌──────────────────────────┐
│  quetxal-prometheus       │ ◀─ 9090 (host)
│  quetxal-grafana          │ ◀─ 3001 (host)
└──────────────────────────┘
```

Both observability containers attach to the same network as the
application services, so they reach them by container hostname
(`api-gateway`, `auth-service`, etc.) without publishing every port
to the host.

## Production

The same config lives in `deployment/kubernetes/charts/monitoring/`
and is enabled with `--set monitoring.enabled=true` on `helm
upgrade`. See `docs/observability/PROMETHEUS.md` for details.
