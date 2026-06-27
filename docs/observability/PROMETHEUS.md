# Prometheus + Grafana — Métricas y Tableros

Este documento describe el stack de métricas en tiempo real (Prometheus + Alertmanager + Grafana + node-exporter + kube-state-metrics) que Quetxal TV despliega para monitorear la salud, latencia y uso de recursos de los microservicios y del cluster de GKE.

> **Justificación del uso de Prometheus + Grafana.** Prometheus se eligió por ser el estándar de facto en monitorización basada en series temporales sobre Kubernetes, y porque su modelo de **scraping activo** encaja perfectamente con GKE, donde cada pod expone un endpoint `/metrics` y Prometheus lo descubre vía anotaciones de Kubernetes. Grafana es la elección natural para visualizar series temporales y soporta un modelo mixto de datasources (Prometheus + Elasticsearch/Loki) en un mismo dashboard. La alternativa (Datadog, New Relic) es excelente pero comercial; el combo Prometheus + Grafana self-hosted entrega el 90% del valor al 10% del costo y se integra nativamente con Helm y Kubernetes.

## 1. Marco Teórico: ¿Qué es Prometheus y cómo funciona?

### 1.1 Modelo de series temporales

Prometheus almacena todas las métricas como **series temporales**. Cada serie tiene:

- Un nombre (ej. `process_cpu_seconds_total`).
- Un conjunto de labels (key-value, ej. `service="api-gateway"`, `pod="api-gateway-abc-123"`).
- Un valor numérico en cada timestamp.

Por ejemplo:

```
process_cpu_seconds_total{service="api-gateway", pod="api-gateway-abc-123"} 12.4 @1700000000
process_cpu_seconds_total{service="api-gateway", pod="api-gateway-abc-123"} 12.6 @1700000001
process_cpu_seconds_total{service="api-gateway", pod="api-gateway-abc-123"} 12.9 @1700000002
```

### 1.2 Recolección activa (scraping)

A diferencia de las métricas que se *envían* a un colector (push), Prometheus **sondea** (pull/scrape) un endpoint HTTP en cada target. Cada target expone `/metrics` con un documento en formato Prometheus. El scrape típico es cada 15-30 segundos.

```
┌──────────────────────────┐
│ Prometheus server          │
│ (config: scrape_configs)   │
└────────┬─────────────────┘
         │  HTTP GET /metrics
         │  cada 15s
         ▼
┌──────────────────────────┐
│ api-gateway pod            │
│  /api/metrics  (Nest)      │
└──────────────────────────┘

(análogamente para auth, fx, …)
```

### 1.3 Descubrimiento de servicios

Prometheus descubre qué pods scrapearear leyendo **anotaciones de Kubernetes**:

- `prometheus.io/scrape: "true"` indica que el pod expone métricas.
- `prometheus.io/port: "3000"` indica el puerto.
- `prometheus.io/path: "/metrics"` indica el path.

Quetxal TV inyecta estas anotaciones automáticamente con el chart Helm cuando se activa `global.metrics.enabled=true`.

### 1.4 PromQL

Prometheus expone un lenguaje de queries propio, **PromQL**, que permite agregar, filtrar y operar sobre series temporales. Ejemplos:

```promql
# CPU usage por servicio (%)
100 - (avg by (service) (rate(process_cpu_seconds_total[5m])) * 100)

# p95 de latencia HTTP por servicio
histogram_quantile(0.95, sum(rate(http_request_duration_seconds_bucket[5m])) by (le, service))

# Memoria RSS por servicio
process_resident_memory_bytes{service!=""}

# Tasa de error 5xx
sum(rate(http_requests_total{status=~"5.."}[5m])) by (service)
  /
sum(rate(http_requests_total[5m])) by (service)
```

Grafana interpreta estas queries en paneles visuales.

### 1.5 Componentes del stack

| Componente | Función |
|---|---|
| **Prometheus** | Almacén de series temporales + scraper + evaluador de reglas |
| **Alertmanager** | Recibe alertas de Prometheus, las deduplica, agrupa y notifica (Slack, PagerDuty, email) |
| **Grafana** | Visualización: dashboards, paneles, alertas, alerting UI |
| **node-exporter** | DaemonSet que expone métricas de hardware del nodo (CPU, RAM, disco, red) |
| **kube-state-metrics** | Deployment que expone métricas de objetos Kubernetes (deployments, pods, HPA) |
| **Exporters por servicio** | Cada microservicio expone `/metrics` con `prom-client` (Node), `prometheus_client` (Python) o `promhttp` (Go) |

### 1.6 Relación con ELK

ELK (logs) y Prometheus (métricas) son **complementarios**:

| Tipo de dato | Stack | Ejemplo |
|---|---|---|
| Métricas numéricas (CPU, RAM, latencia, RPS) | Prometheus + Grafana | "El api-gateway está usando 80% de CPU" |
| Eventos transaccionales (logs) | ELK | "El usuario 1234 hizo login" |

Hoy **Grafana no muestra logs** y **Kibana no muestra métricas**: cada panel es exclusivo de su stack. Esta separación se mantiene intencionalmente por simplicidad operativa.

---

## 2. Configuración paso a paso

### 2.1 Pre-requisitos

- Cluster de Kubernetes con Helm 3.
- Permisos para crear el namespace `monitoring`.
- Microservicios con endpoint `/metrics` activo (ver §3).

### 2.2 Habilitar métricas en los microservicios

Cada Deployment del chart principal tiene anotaciones Prometheus inyectadas automáticamente cuando se activa `global.metrics.enabled=true`:

```yaml
metadata:
  annotations:
    prometheus.io/scrape: "true"
    prometheus.io/port: 3000
    prometheus.io/path: /metrics
    prometheus.io/scheme: http
```

api-gateway usa `/api/metrics` (el resto usa `/metrics`).

### 2.3 Despliegue del stack

```bash
cd deployment/kubernetes
helm dependency update charts/monitoring
helm upgrade --install quetxal . \
  --set monitoring.enabled=true \
  --set 'monitoring.grafana.ingress.host=grafana.1.2.3.4.nip.io' \
  --set 'monitoring.grafana.adminPassword=CHANGE_ME' \
  --set global.metrics.enabled=true \
  --atomic --timeout 15m
```

Recursos desplegados:

| Recurso | Tipo | Réplicas | Notas |
|---|---|---|---|
| `prometheus` | Deployment | 1 | Auto-discovery via ServiceMonitor / annotations |
| `prometheus-config` | ConfigMap | — | `prometheus.yml` con scrape_configs |
| `prometheus-rules` | ConfigMap | — | 7 reglas de alerta Quetxal |
| `alertmanager` | Deployment | 1 | Webhook receiver |
| `grafana` | Deployment | 1 | Dashboards auto-provisionados |
| `grafana-credentials` | Secret | — | admin user/password |
| `grafana-datasources` | ConfigMap | — | Prometheus + Loki |
| `grafana-dashboards-*` | ConfigMap | — | Dashboards Quetxal |
| `grafana` | Ingress | — | Basic auth at edge |
| `node-exporter` | DaemonSet | 1/nodo | Métricas de hardware |
| `kube-state-metrics` | Deployment | 1 | Métricas de objetos K8s |

### 2.4 Despliegue de los exporters

#### 2.4.1 `/metrics` por servicio (cada pod)

| Stack | Implementación | Endpoint | Paquete |
|---|---|---|---|
| Node/Nest (api-gateway, auth, fx, notification, subscription, watch-party) | `MetricsController` con `prom-client` | `/api/metrics` (gateway) o `/metrics` (resto) | `prom-client@^15.1.3` |
| Node/Express (catalog) | `prom-client` integrado en `health.server.ts` | `/metrics` | `prom-client@^15.1.3` |
| Python (rating, recommendation) | `prometheus_client` | `/metrics` | `prometheus-client==0.20.0` |
| Go (history) | `promhttp.Handler` | `/metrics` | `prometheus/client_golang` |

#### 2.4.2 node-exporter (DaemonSet)

Cada nodo del cluster corre un pod `node-exporter` con `hostNetwork: true` y mounts en `/proc`, `/sys`, `/`. Esto expone:

- `node_cpu_seconds_total{mode=...}` — uso de CPU por modo.
- `node_memory_MemTotal_bytes`, `node_memory_MemAvailable_bytes` — memoria.
- `node_filesystem_size_bytes`, `node_filesystem_avail_bytes` — disco.
- `node_network_receive_bytes_total`, `node_network_transmit_bytes_total` — red (bytes).
- `node_network_receive_packets_total`, `node_network_transmit_packets_total` — red (paquetes).
- `node_disk_read_bytes_total`, `node_disk_written_bytes_total` — I/O de disco.
- `node_load1`, `node_load5`, `node_load15` — load average.

#### 2.4.3 kube-state-metrics (Deployment)

Lee la API de Kubernetes y expone métricas como:

- `kube_pod_container_status_restarts_total` — restarts de un contenedor.
- `kube_deployment_status_replicas_available` — réplicas listas de un deployment.
- `kube_statefulset_status_replicas_current` — réplicas de un StatefulSet.
- `kube_node_status_condition{condition="Ready",status="true"}` — nodos Ready.

### 2.5 Configuración de Prometheus

`prometheus.yml` en el ConfigMap define:

```yaml
global:
  scrape_interval: 30s
  evaluation_interval: 30s
  external_labels:
    cluster: quetxal-tv

rule_files:
  - /etc/prometheus/rules/*.yml

alerting:
  alertmanagers:
    - static_configs:
        - targets: ['alertmanager:9093']

scrape_configs:
  - job_name: 'quetxal-services'
    kubernetes_sd_configs:
      - role: pod
    relabel_configs:
      - source_labels: [__meta_kubernetes_pod_annotation_prometheus_io_scrape]
        action: keep
        regex: "true"
      - source_labels: [__meta_kubernetes_pod_annotation_prometheus_io_port]
        action: replace
        target_label: __address__
        regex: (.+)
      - source_labels: [__meta_kubernetes_pod_annotation_prometheus_io_path]
        action: replace
        target_label: __metrics_path__
        regex: (.+)
      - source_labels: [__meta_kubernetes_namespace]
        target_label: namespace
      - source_labels: [__meta_kubernetes_pod_name]
        target_label: pod
      - source_labels: [__meta_kubernetes_pod_label_app]
        target_label: service

  - job_name: 'kubernetes-nodes'
    kubernetes_sd_configs:
      - role: endpoints
        namespaces: [monitoring]
    relabel_configs:
      - source_labels: [__meta_kubernetes_service_label_app_kubernetes_io_name]
        action: replace
        target_label: job
        regex: node-exporter
      - target_label: endpoint
        replacement: metrics

  - job_name: 'kube-state-metrics'
    static_configs:
      - targets: ['kube-state-metrics:8080']
```

### 2.6 Reglas de alerta

El ConfigMap `prometheus-rules` incluye 7 reglas:

| Alerta | Expresión | Severidad |
|---|---|---|
| `QuetxalPodCrashLooping` | restart rate + CrashLoopBackOff | critical |
| `QuetxalServiceDown` | `up == 0` por 3m | critical |
| `QuetxalHighCpuUsage` | node CPU > 80% por 10m | warning |
| `QuetxalHighMemoryUsage` | node memory used > 85% por 10m | warning |
| `QuetxalDiskSpaceLow` | node disk used > 80% por 10m | warning |
| `QuetxalHighErrorRate` | 5xx ratio > 5% por 5m | warning |
| `QuetxalHighP95Latency` | p95 latency > 1s por 10m | warning |

### 2.7 Acceder a Grafana

Tras el deploy, Grafana está expuesto por Ingress con basic-auth:

```bash
# Port-forward para tests locales
kubectl -n monitoring port-forward svc/grafana 3000:3000
open http://localhost:3000
# user: admin
# password: (el --set monitoring.grafana.adminPassword=)
```

O bien vía Ingress en producción:

```
https://grafana.1.2.3.4.nip.io
```

### 2.8 Capturas de referencia (dashboards)

> **Nota**: las capturas de los dashboards se generan durante la verificación E2E. Para producirlas en el entorno de pruebas, abrir Grafana y navegar a los dashboards provisionados.

**Dashboard "Quetxal - Platform Overview"**:

| Panel | Métrica | Tipo de panel |
|---|---|---|
| Cluster CPU | `100 - (avg by (instance) (rate(node_cpu_seconds_total{mode="idle"}[5m])) * 100)` | time-series |
| Cluster Memory | `(1 - (node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes)) * 100` | time-series |
| Cluster Network | `rate(node_network_receive_bytes_total[5m])` y `rate(node_network_transmit_bytes_total[5m])` | time-series |
| Service Health | `up{job=~"quetxal-services|kubernetes-nodes"}` | stat |

**Dashboard "Quetxal - Service Latency"** (sugerido para agregar):

- p50, p95, p99 de latencia HTTP por servicio.
- RPS por endpoint.
- Distribución de status codes.

**Dashboard "Quetxal - Hardware"** (sugerido):

- CPU por nodo.
- RAM por nodo.
- Disco por nodo.
- Network RX/TX por nodo.

### 2.9 Verificación post-deploy

```bash
# Prometheus targets
kubectl -n monitoring port-forward svc/prometheus 9090:9090
open http://localhost:9090/targets
# Todos los targets deben estar en "up"

# Alertmanager UI
kubectl -n monitoring port-forward svc/alertmanager 9093:9093
open http://localhost:9093
```

Probar que el `/metrics` de un servicio responde dentro del cluster:

```bash
kubectl exec -n quetxal-tv deploy/api-gateway -- \
  curl -s http://localhost:3000/api/metrics | head -10
# Salida esperada:
# # HELP process_cpu_user_seconds_total Total user CPU time spent in seconds.
# # TYPE process_cpu_user_seconds_total counter
# process_cpu_user_seconds_total 0.123456
# ...
```

---

## 3. Verificación local (sin Kubernetes)

Para validar el stack sin desplegar a GKE, se incluye un compose local que une Prometheus + Grafana a la red de la app:

```bash
cd infra/observability/monitoring
docker compose up -d
# Prometheus:  http://localhost:9090
# Grafana:     http://localhost:3001  (admin / quetxal-admin)
```

`prometheus.yml` en ese compose scrapea los servicios por hostname de Docker:

```yaml
scrape_configs:
  - job_name: 'quetxal-api-gateway'
    metrics_path: /api/metrics
    static_configs:
      - targets: ['api-gateway:3000']
  - job_name: 'quetxal-services'
    metrics_path: /metrics
    static_configs:
      - targets: ['auth-service:3000', 'fx-service:3001', ...]
```

Verificación con query real:

```bash
curl -s http://localhost:9090/api/v1/query?query=up \
  | python3 -c "import json,sys; d=json.load(sys.stdin); \
      [print(t['metric'].get('service'), t['value'][1]) for t in d['data']['result']]"
# auth-service         1
# api-gateway          1
# catalog-service      1
# ...
```

Para Prometheus + Grafana en el cluster de Kubernetes, ver §2.

---

## 4. Tabla resumen de la cobertura Prometheus

| Componente | Archivo | Documentado en |
|---|---|---|
| Chart Helm | `deployment/kubernetes/charts/monitoring/` | §2.3 |
| Config Prometheus | `.../monitoring/charts/prometheus/templates/prometheus.yaml` | §2.5 |
| Alertas Prometheus | `.../monitoring/charts/prometheus/templates/prometheus.yaml` (sección rules) | §2.6 |
| Subchart Grafana | `.../monitoring/charts/grafana/` | §2.7 |
| Subchart Alertmanager | `.../monitoring/charts/alertmanager/` | §2.6 |
| Subchart node-exporter | `.../monitoring/charts/node-exporter/` | §2.4.2 |
| Subchart kube-state-metrics | `.../monitoring/charts/kube-state-metrics/` | §2.4.3 |
| Endpoint `/metrics` por servicio | código fuente de cada servicio | §2.4.1 |
| Local dev compose | `infra/observability/monitoring/docker-compose.yml` | §3 |
| Anotaciones Helm por pod | `deployment/kubernetes/charts/<svc>/templates/deployment.yaml` | §2.2 |
