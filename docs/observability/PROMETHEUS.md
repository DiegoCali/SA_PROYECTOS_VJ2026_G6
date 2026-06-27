# Prometheus + Grafana (metrics) — Quetxal TV

This stack provides real-time hardware and network metrics from every
node plus per-service request metrics scraped by Prometheus. Grafana
visualises them in dashboards served behind a basic-auth Ingress.

> **Persistence is volatile** (`emptyDir`). Metrics are wiped on pod
> restart. Swap for `PersistentVolumeClaim`s if you need history
> across restarts.

## Architecture

```
┌────────────────────┐  /metrics    ┌──────────────────┐
│  Quetxal services   │ ──────────▶ │  Prometheus       │
│  (api-gateway,      │             │  (configmap       │
│   auth, fx, …)      │             │   discovery)      │
└────────────────────┘             └─────────┬─────────┘
        ▲  /metrics                            │ PromQL
        │                                      ▼
┌────────────────────┐              ┌──────────────────┐
│  node-exporter     │ ────────────▶│  Alertmanager      │ ──▶ (future webhook)
│  (DaemonSet)        │              │  (rules)           │
└────────────────────┘              └────────┬──────────┘
        ▲  /metrics                          │ alerts
        │                                     ▼
┌────────────────────┐             ┌──────────────────┐
│  kube-state-metrics│ ────────────│  Grafana           │
│  (Deployment)       │             │  (Ingress,         │
└────────────────────┘             │   basic auth)      │
                                    └──────────────────┘
```

## Production (GKE)

The stack ships as the `monitoring` Helm subchart of
`deployment/kubernetes/`. Enable it per environment with:

```bash
helm upgrade --install quetxal ./deployment/kubernetes \
  --set monitoring.enabled=true \
  --set 'monitoring.grafana.ingress.host=grafana.$INGRESS_IP.nip.io' \
  --set 'monitoring.grafana.adminPassword=$GRAFANA_PASSWORD' \
  --set global.metrics.enabled=true \
  --set 'global.ingress.host=quetxal.$INGRESS_IP.nip.io' \
  --atomic --timeout 15m
```

Resources deployed (in addition to the application stack):

| Resource | Kind | Replicas | Notes |
|---|---|---|---|
| `prometheus` | Deployment | 1 | Self-discovery via ServiceMonitor / annotations |
| `prometheus-config` | ConfigMap | — | `prometheus.yml` (scrape + rules) |
| `prometheus-rules` | ConfigMap | — | 7 Quetxal alert rules |
| `alertmanager` | Deployment | 1 | Webhook receiver (configurable) |
| `grafana` | Deployment | 1 | Dashboards auto-provisioned |
| `grafana-credentials` | Secret | — | admin user / password |
| `grafana-datasources` | ConfigMap | — | Prometheus + Loki |
| `grafana-dashboards-config` | ConfigMap | — | Dashboard provider config |
| `grafana-dashboards` | ConfigMap | — | Quetxal Overview JSON |
| Grafana Ingress | Networking/v1 | — | Basic auth at edge |
| `node-exporter` | DaemonSet | 1/node | Host hardware metrics |
| `kube-state-metrics` | Deployment | 1 | K8s object metrics |

## Per-service `/metrics` endpoint

Every backend service now ships a `/metrics` HTTP endpoint:

- **Node/Nest services** use `prom-client` (default process + nodejs
  metrics). Mounted at `/api/metrics` for `api-gateway` and `/metrics`
  for the other Nest services.
- **Python (Flask + gRPC) services** use `prometheus_client`. Mounted
  at `/metrics` on the same HTTP port that serves `/health`.
- **history-service (Go)** uses `promhttp`. Mounted at `/metrics` on
  the same HTTP port that serves `/health`.

The Helm chart adds the `prometheus.io/scrape: "true"` annotation to
every backend Deployment when `global.metrics.enabled=true`, plus a
`prometheus.io/port` and `prometheus.io/path` per service so
Prometheus' Kubernetes service discovery finds them automatically.

## Alerts shipped

The `prometheus-rules` ConfigMap includes:

| Alert | Expression | Severity |
|---|---|---|
| `QuetxalPodCrashLooping` | restart rate + CrashLoopBackOff | critical |
| `QuetxalServiceDown` | `up{job="quetxal-services"} == 0` for 3m | critical |
| `QuetxalHighCpuUsage` | node CPU > 80% for 10m | warning |
| `QuetxalHighMemoryUsage` | node memory used > 85% for 10m | warning |
| `QuetxalDiskSpaceLow` | node disk used > 80% for 10m | warning |
| `QuetxalHighErrorRate` | 5xx ratio > 5% for 5m | warning |
| `QuetxalHighP95Latency` | p95 latency > 1s for 10m | warning |

## Grafana dashboards

The chart auto-provisions a `Quetxal - Platform Overview` dashboard
with four panels:

- **Cluster CPU** — per-node CPU usage.
- **Cluster Memory** — per-node memory usage.
- **Cluster Network** — `node_network_receive/transmit_bytes_total`.
- **Service Health** — `up` for every Quetxal service.

More dashboards can be added by:

1. Drop a JSON file in `dashboards/` and reference it in the
   `monitoring/values.yaml` `grafana.dashboards` map.
2. Re-render with `helm template` and apply.

## Local development

There is no local docker-compose variant for the monitoring stack
(ECK-style installation is complex). For local dev, point Grafana at
a local Prometheus via `docker run` and scrape your local
api-gateway manually:

```bash
docker run -d --name quetxal-prometheus -p 9090:9090 \
  -v $PWD/infra/observability/monitoring/prometheus.yml:/etc/prometheus/prometheus.yml \
  quay.io/prometheus/prometheus:v2.51.2 \
  --config.file=/etc/prometheus/prometheus.yml

docker run -d --name quetxal-grafana -p 3001:3000 \
  grafana/grafana:10.4.2
```

Then visit http://localhost:9090 (Prometheus) and
http://localhost:3001 (Grafana, default admin/admin).

## Hardware and network metrics

`node-exporter` (DaemonSet, one per node) provides:

- `node_cpu_seconds_total{mode=...}`
- `node_memory_MemTotal_bytes`, `node_memory_MemAvailable_bytes`
- `node_filesystem_size_bytes`, `node_filesystem_avail_bytes`
- `node_network_receive_bytes_total`, `node_network_transmit_bytes_total`
- `node_network_receive_packets_total`, `node_network_transmit_packets_total`
- `node_disk_read_bytes_total`, `node_disk_written_bytes_total`
- `node_load1`, `node_load5`, `node_load15`

`kube-state-metrics` (Deployment) provides cluster-level metrics
about deployments, pods, HPA, PDB, etc.

## Accessing the UI

After `helm upgrade --install ... --set monitoring.enabled=true`:

```bash
# Port-forward for local testing
kubectl port-forward -n monitoring svc/grafana 3000:3000

# Or via the Ingress (replace with the real host set at install time)
open https://grafana.quetxal.1.2.3.4.nip.io/
# user: admin
# password: (whatever --set monitoring.grafana.adminPassword= set)
```

## Disabling the stack

Set `monitoring.enabled=false` (and `global.metrics.enabled=false`).
The rest of the application continues to expose `/metrics` but
nothing scrapes it.
