# Observability stacks

This folder tracks the two observability stacks for Quetxal TV.

## Layout

| Path | Purpose |
|---|---|
| `../../deployment/kubernetes/charts/observability/` | ELK chart (ES + Logstash + Kibana + Filebeat) for GKE |
| `../../deployment/kubernetes/charts/monitoring/` | Prometheus + Grafana + Alertmanager + node-exporter + kube-state-metrics for GKE |
| `elk/docker-compose.elk.yml` | Local ELK dev stack (no Helm) |
| `elk/filebeat.yml` | Filebeat config used by the dev compose |
| `elk/logstash/pipeline/logstash.conf` | Logstash pipeline (Beats → ES, JSON parse) |
| `elk/kibana/dashboards/` | Starter dashboards exported as NDJSON |
| `../../dashboards/` | Grafana dashboard JSON files |
| `../../docs/observability/ELK.md` | End-to-end ELK documentation |
| `../../docs/observability/PROMETHEUS.md` | End-to-end Prometheus + Grafana documentation |

## When to use which

- **Local dev:** `infra/observability/elk/docker-compose.elk.yml` for
  logs. For metrics, run Prometheus + Grafana locally with
  `docker run` (see `../../docs/observability/PROMETHEUS.md`).
- **Staging / prod:** Helm charts, enabled via
  `helm upgrade --install quetxal ./deployment/kubernetes --set observability.enabled=true --set monitoring.enabled=true`.

## Enabling a stack

```bash
# ELK only
helm upgrade --install quetxal ./deployment/kubernetes \
  --set observability.enabled=true \
  --set 'global.ingress.host=quetxal.1.2.3.4.nip.io' \
  --atomic --timeout 15m

# Monitoring only
helm upgrade --install quetxal ./deployment/kubernetes \
  --set monitoring.enabled=true \
  --set 'monitoring.grafana.ingress.host=grafana.1.2.3.4.nip.io' \
  --set global.metrics.enabled=true \
  --atomic --timeout 15m

# Both
helm upgrade --install quetxal ./deployment/kubernetes \
  --set observability.enabled=true \
  --set monitoring.enabled=true \
  --set global.metrics.enabled=true \
  --atomic --timeout 15m
```
