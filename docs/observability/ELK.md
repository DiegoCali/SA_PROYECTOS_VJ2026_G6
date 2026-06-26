# ELK Stack (logs) — Quetxal TV

This stack centralises application logs in Elasticsearch, exposes them
via Kibana, and feeds them from every pod through a Filebeat DaemonSet
that hands off to Logstash.

> **Persistence is volatile** (emptyDir). Logs are wiped on pod
> restart. Swap `emptyDir` for a `PersistentVolumeClaim` when you need
> history across restarts.

## Architecture

```
┌─────────────────────┐   stdout/stderr   ┌──────────────┐
│  application pods   │ ────────────────▶ │  Filebeat    │
└─────────────────────┘                   │  (DaemonSet) │
                                          └──────┬───────┘
                                                 │ 5044
                                                 ▼
                                          ┌──────────────┐
                                          │  Logstash    │
                                          │  (pipeline)  │
                                          └──────┬───────┘
                                                 │ HTTP
                                                 ▼
                                          ┌──────────────┐
                                          │ Elasticsearch│ ──── Kibana UI
                                          └──────────────┘   (5601)
```

## Production (GKE)

The stack ships as the `observability` Helm subchart of
`deployment/kubernetes/`. Enable it per environment with:

```bash
helm upgrade --install quetxal ./deployment/kubernetes \
  --set observability.enabled=true \
  --set "global.ingress.host=quetxal.$INGRESS_IP.nip.io" \
  --atomic --timeout 15m
```

Resources deployed (in addition to the application stack):

| Resource | Kind | Default | Notes |
|---|---|---|---|
| `elasticsearch` | Deployment | 1 replica | Single-node, no xpack security |
| `elasticsearch-discovery` | Service | headless | Used for cluster discovery |
| `kibana` | Deployment | 1 replica | UI on port 5601 |
| `logstash` | Deployment | 1 replica | Beats input on 5044 |
| `logstash-pipeline` | ConfigMap | — | `logstash.conf` |
| `filebeat-config` | ConfigMap | — | `filebeat.yml` |
| `filebeat` | ServiceAccount/ClusterRole/Binding | — | Tails `/var/log/containers` |
| `filebeat` | DaemonSet | 1 per node | Host network enabled |

Resources are namespaced via the rendered templates; deploy into a
dedicated `observability` namespace by setting
`observability.global.namespace` (and creating it beforehand).

Access Kibana through the same ingress as the application:

```yaml
- path: /kibana
  pathType: Prefix
  backend:
    service:
      name: kibana
      port: 5601
```

(Add the rule to your Ingress template if it isn't already present.)

## Local development

The same stack can run via plain Docker Compose (no Helm required) for
developer machines:

```bash
docker compose -f infra/observability/elk/docker-compose.elk.yml up -d
# wait ~30s for Elasticsearch to become healthy
open http://localhost:5601
```

Filebeat tails `/var/lib/docker/containers/*.log` for any container
with the label `quetxal_logging=true`. Tag the Quetxal TV services
with that label in the dev compose file if you want their logs
ingested.

## Log format

All Quetxal TV services emit one JSON object per line to `stdout`
(info/debug) or `stderr` (warn/error). The shared loggers live at:

- Node: `src/common/logger/logger.ts`
- Python: `src/common/logger_py/logger.py`
- Go: `src/history-service/internal/logger/logger.go`

Every record carries the same top-level fields:

| Field | Description |
|---|---|
| `ts` | ISO-8601 timestamp (UTC) |
| `level` | `debug`, `info`, `warning`/`warn`, `error` |
| `msg` | Human-readable message |
| `context` | Service class or module tag (e.g. `RatingService`) |
| `service` | Service name (`SERVICE_NAME` env, default by project) |
| `host` | Hostname (`HOSTNAME` env) |
| `pid` | Process ID |

Logstash promotes structured fields into top-level ES fields when the
body is valid JSON, so fields like `profile_id`, `content_id`, or
`error_message` end up queryable directly.

## Kibana — first run

1. Open Kibana.
2. **Stack Management → Index Patterns** → create an index pattern
   matching `quetxal-*`.
3. Time field: pick `@timestamp`.
4. **Discover** to start querying.
5. **Dashboard** → import the recommended
   `audit-overview.ndjson` shipped at
   `infra/observability/elk/kibana/dashboards/audit-overview.ndjson`.

## Troubleshooting

- **No data in Kibana** — check the Filebeat pods (`kubectl -n
  observability logs ds/filebeat`). They should be tailing
  `/var/log/containers/*.log` and shipping to `logstash:5044`.
- **Logstash complains about a missing index template** — fine; the
  daily `quetxal-YYYY.MM.dd` index is created lazily on first
  document.
- **Storage fills up** — add an ILM policy on the index pattern or
  upgrade to a PVC-backed Elasticsearch chart.

## Dashboards

The repo ships a starter dashboard at
`infra/observability/elk/kibana/dashboards/audit-overview.ndjson`
that groups logs by service, error rate, and recent user activity.
Import it via **Kibana → Stack Management → Saved Objects → Import**.

## Disabling the stack

Set `observability.enabled=false` (Helm) or stop the local compose
project. The rest of the application continues to log to stdout.
