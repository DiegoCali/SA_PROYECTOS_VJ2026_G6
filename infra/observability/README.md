# Observability stack

This folder tracks the centralised observability stacks for Quetxal
TV.

## Layout

| Path | Purpose |
|---|---|
| `../deployment/kubernetes/charts/observability/` | Production-grade Helm chart (ES + Logstash + Kibana + Filebeat) for GKE |
| `elk/docker-compose.elk.yml` | Local dev compose that brings up the same stack with `docker compose up` |
| `elk/filebeat.yml` | Filebeat autodiscover config used by the dev compose |
| `elk/logstash/pipeline/logstash.conf` | Logstash pipeline (Beats → ES, JSON parse) |
| `elk/kibana/dashboards/` | Starter dashboards exported as NDJSON |
| `../../docs/observability/ELK.md` | End-to-end documentation |
| `../../docs/observability/PROMETHEUS.md` | (Iteración 4) Prometheus + Grafana docs |

## When to use which

- **Local dev:** `infra/observability/elk/docker-compose.elk.yml`.
  Quick, no Helm required, no persistence.
- **Staging / prod:** Helm chart, enabled via
  `helm upgrade --install quetxal ./deployment/kubernetes --set observability.enabled=true`.
