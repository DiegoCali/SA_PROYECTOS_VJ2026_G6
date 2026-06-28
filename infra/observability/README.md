# Observabilidad — Stack ELK y Prometheus + Grafana

Este documento describe las dos herramientas de observabilidad desplegadas sobre el clúster GKE de **Quetxal TV**:

1. **Stack ELK (Elasticsearch + Logstash + Kibana)** — recolección, transformación y visualización de logs transaccionales y de auditoría.
2. **Prometheus + Grafana** — recolección activa (scraping) de métricas de tiempo de ejecución y tableros de telemetría.

Ambas pilas se despliegan dentro del mismo Helm chart monolítico (`deployment/kubernetes`) en el namespace `quetxal-tv-prod`, junto a los microservicios de negocio.

---

## Índice

- [1. Stack ELK](#1-stack-elk)
  - [1.1 ¿Qué es y cómo funciona?](#11-qué-es-y-cómo-funciona)
  - [1.2 Arquitectura de recolección](#12-arquitectura-de-recolección)
  - [1.3 Configuración paso a paso](#13-configuración-paso-a-paso)
    - [1.3.1 Habilitar el stack en el chart](#131-habilitar-el-stack-en-el-chart)
    - [1.3.2 Inyección de streams desde los microservicios](#132-inyección-de-streams-desde-los-microservicios)
    - [1.3.3 Configuración de Filebeat (agente)](#133-configuración-de-filebeat-agente)
    - [1.3.4 Configuración de Logstash (filtros)](#134-configuración-de-logstash-filtros)
    - [1.3.5 Configuración de Elasticsearch (índices)](#135-configuración-de-elasticsearch-índices)
    - [1.3.6 Configuración de Kibana (Data View)](#136-configuración-de-kibana-data-view)
    - [1.3.7 Verificación de indexación de logs](#137-verificación-de-indexación-de-logs)
- [2. Prometheus + Grafana](#2-prometheus--grafana)
  - [2.1 ¿Qué es y cómo funciona?](#21-qué-es-y-cómo-funciona)
  - [2.2 Modelo de series temporales y scraping](#22-modelo-de-series-temporales-y-scraping)
  - [2.3 Configuración paso a paso](#23-configuración-paso-a-paso)
    - [2.3.1 Habilitar monitoring en el chart](#231-habilitar-monitoring-en-el-chart)
    - [2.3.2 Métricas de aplicación (quetxal-services)](#232-métricas-de-aplicación-quetxal-services)
    - [2.3.3 Exporters desplegados](#233-exporters-desplegados)
    - [2.3.4 Configuración de Prometheus (scrape jobs)](#234-configuración-de-prometheus-scrape-jobs)
    - [2.3.5 Provisioning de Grafana (datasource + dashboard)](#235-provisioning-de-grafana-datasource--dashboard)
    - [2.3.6 Verificación de telemetría viva](#236-verificación-de-telemetría-viva)
- [3. URLs externas de acceso](#3-urls-externas-de-acceso)

---

## 1. Stack ELK

### 1.1 ¿Qué es y cómo funciona?

ELK es el acrónimo de tres proyectos de Elastic que en conjunto forman una plataforma de **centralización y búsqueda de logs**:

| Componente | Rol | Análogo en el sistema |
|---|---|---|
| **Elasticsearch** | Base de datos distribuida orientada a búsqueda full-text. Almacena los documentos de log indexados por fecha (`quetxal-YYYY.MM.DD`). | "Disco duro" de los logs. |
| **Logstash** | Pipeline de procesamiento de streams. Recibe eventos crudos, aplica filtros (parseo JSON, remoción de campos problemáticos, normalización de fechas) y los reenvía a Elasticsearch. | "Tubería" que limpia los logs antes de guardarlos. |
| **Kibana** | UI web sobre Elasticsearch. Permite buscar, filtrar, agregar y visualizar los documentos indexados. | "Consola de búsqueda" para los operadores. |

En este proyecto se complementa con un cuarto componente:

| Componente | Rol |
|---|---|
| **Filebeat** | Agente (DaemonSet) instalado en cada nodo GKE. Lee los archivos `*.log` que Kubernetes monta desde `stdout/stderr` de los pods (`/var/log/containers/*.log`) y los envía a Logstash. |

#### Modelo de flujo

```mermaid
flowchart LR
    A[Microservicio<br/>Pod] -->|stdout/stderr| B[/var/log/containers/<br/>pod.log en el nodo/]
    B -->|tail + parse| C[Filebeat<br/>DaemonSet]
    C -->|JSON por línea| D[Logstash<br/>Deployment :5044]
    D -->|filter mutate / date| D
    D -->|PUT /<indice>/_doc| E[Elasticsearch<br/>StatefulSet :9200]
    E -->|GET /_search| F[Kibana<br/>Deployment :5601<br/>Data View + Discover]
```

#### Características clave

- **Sin agentes en la aplicación.** Los microservicios solo escriben a `stdout` (lo que ya hacen por default en Kubernetes). Filebeat se encarga de recolectar.
- **Indexación por día.** Logstash nombra los índices `quetxal-YYYY.MM.DD`. Elasticsearch crea uno nuevo cada día; los antiguos se pueden eliminar con una ILM policy.
- **Búsqueda por tiempo.** Kibana exige un campo de tiempo (`timeFieldName`). En este proyecto se usa `@timestamp`, normalizado por Logstash.
- **Resiliencia.** Si Logstash está caído, Filebeat retiene los eventos en su buffer y los reenvía cuando se recupera. Si Elasticsearch está caído, Logstash los retiene y los entrega al levantar.

### 1.2 Arquitectura de recolección

#### Tipos de logs recolectados

| Categoría | Origen | Ejemplos |
|---|---|---|
| **Transaccionales** | Microservicios de negocio (`api-gateway`, `auth-service`, `catalog-service`, etc.) | `POST /api/auth/login 200 12ms`, `gRPC GetPlan OK`, `WatchPartyGateway: new connection` |
| **Auditoría del sistema** | Triggers PostgreSQL, gRPC events de admin, login/logout, cambios de credenciales | `user_credentials_audit: user_id=X action=UPDATE password`, `admin_audit: content_id=Y action=DELETE` |
| **Infraestructura** | Kubernetes events, pods que se reinician, HPA | Visible en Grafana (no en ELK), pero Filebeat también los recoge si están en `/var/log/containers` |

#### Por qué Filebeat (y no un sidecar)

- **DaemonSet** garantiza que haya un agente por nodo. No se pierde ningún log aunque el Pod se mueva de nodo.
- **Ligero.** Filebeat está escrito en Go, consume < 100 MB de RAM.
- **Backpressure nativo.** Si Logstash no responde, Filebeat aplica la política configurada (descartar, bloquear, guardar en disco).
- **Sin tocar el Dockerfile del microservicio.** No requiere imágenes custom; se monta `hostPath` del nodo.

### 1.3 Configuración paso a paso

Toda la configuración se aplica vía Helm. El sub-chart `observability` vive en `deployment/kubernetes/charts/observability/`.

#### 1.3.1 Habilitar el stack en el chart

`deployment/kubernetes/values-test.yaml` activa observability y configura los hosts de Ingress:

```yaml
observability:
  enabled: true
  kibana:
    ingress:
      enabled: true
      host: "kibana.35.202.160.234.nip.io"
```

> Los valores sensibles (credenciales SMTP, DB password, etc.) se inyectan en el despliegue real mediante `--set global.secrets.*=...` desde el workflow `cd-release.yml` o desde `values-secret.yaml` para pruebas locales. **Nunca se commitean al repositorio.**

#### 1.3.2 Inyección de streams desde los microservicios

**No hay código de instrumentación explícito.** Los microservicios usan `console.log` / `console.error` (Node.js) o `fmt.Println` (Go) o `print()` (Python). El `runtime` de cada contenedor redirige automáticamente a `stdout`/`stderr`, y el `kubelet` los captura y los rota en `/var/log/containers/<pod>_<ns>_<container>-<id>.log`.

```yaml
# deployment/kubernetes/charts/<servicio>/templates/deployment.yaml
containers:
  - name: api-gateway
    image: ...
    # Sin volumen extra, sin sidecar: stdout/stderr van al driver de logs del kubelet
```

Para que el cliente HTTP gRPC y Express registren cada request, cada servicio embebe un middleware mínimo. Ejemplo (Node.js / NestJS):

```typescript
@Injectable()
export class HttpLoggerMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    const start = Date.now();
    res.on('finish', () => {
      const ms = Date.now() - start;
      console.log(JSON.stringify({
        ts: new Date().toISOString(),
        level: 'info',
        service: 'api-gateway',
        method: req.method,
        path: req.originalUrl,
        status: res.statusCode,
        duration_ms: ms,
        user_id: req.user?.id ?? null,
      }));
    });
    next();
  }
}
```

El formato `JSON.stringify` produce una línea por request. **Esta es la convención de log estructurado** que Logstash luego parsea.

#### 1.3.3 Configuración de Filebeat (agente)

`deployment/kubernetes/charts/observability/charts/filebeat/templates/filebeat.yaml` define el ConfigMap con `filebeat.yml`:

```yaml
filebeat.inputs:
  - type: container
    paths:
      - /var/log/containers/*.log
    processors:
      - add_kubernetes_metadata:
          host: ${NODE_NAME}
          matchers:
            - logs_path:
                logs_path: /var/log/containers/

output.logstash:
  hosts: ["logstash:5044"]
```

Y se monta el `hostPath` del nodo:

```yaml
volumeMounts:
  - name: varlog
    mountPath: /var/log
    readOnly: true
  - name: varlibdockercontainers
    mountPath: /var/log/pods
    readOnly: true
  - name: var-lib
    mountPath: /var/lib
    readOnly: true
```

**Fix crítico aplicado en sesión 4:** el `ClusterRoleBinding` que da permisos a Filebeat para listar `nodes`, `pods` y `namespaces` apuntaba a `namespace: observability` (que no existía). Se corrigió a `namespace: {{ .Release.Namespace }}` (es decir, `quetxal-tv-prod`).

```yaml
# Antes (roto):
subjects:
  - kind: ServiceAccount
    name: filebeat
    namespace: {{ .Values.namespace | default "observability" }}
# Después (correcto):
subjects:
  - kind: ServiceAccount
    name: filebeat
    namespace: {{ .Release.Namespace }}
```

#### 1.3.4 Configuración de Logstash (filtros)

`deployment/kubernetes/charts/observability/charts/logstash/templates/logstash.yaml` define los `filter` que limpian los eventos antes de enviarlos a Elasticsearch.

```yaml
filter {
  # Eliminar campo 'ts' que Go emite como float en notación científica
  # y rompe el parseo de fecha en Elasticsearch.
  mutate {
    remove_field => [ "[doc][ts]", "ts" ]
  }

  # Parsear JSON si la línea del log es JSON (logs de Node.js)
  json {
    source => "message"
    target => "doc"
    skip_on_invalid_json => true
  }

  # Promover @timestamp desde doc.ts cuando esté presente y sea válido
  if [doc][ts] {
    date {
      match => [ "[doc][ts]", "ISO8601" ]
      target => "@timestamp"
    }
  }

  # Añadir metadata de Kubernetes provista por Filebeat
  if [kubernetes] {
    mutate {
      add_field => {
        "service" => "%{[kubernetes][container][name]}"
        "namespace" => "%{[kubernetes][namespace]}"
        "pod" => "%{[kubernetes][pod][name]}"
      }
    }
  }
}

output {
  elasticsearch {
    hosts => ["http://elasticsearch:9200"]
    index => "quetxal-%{+YYYY.MM.dd}"
  }
}
```

**Fix crítico aplicado en sesión 4:** los exporters de Go (gcm, etc.) emitían `ts` como float en notación científica (`0.17826012171224964e10`). Elasticsearch lo infería como `date` y fallaba con `[1:414] failed to parse field [doc.ts]`. El `mutate { remove_field => [ "[doc][ts]", "ts" ] }` lo soluciona y deja que `@timestamp` (ya correcto) sea la única fuente de tiempo.

**Recursos de JVM:** Logstash OOMKilled con `LS_JAVA_OPTS=-Xms128m -Xmx128m`. Se subió a `-Xms256m -Xmx512m` con `resources.limits.memory: 1Gi`. Misma corrección para Elasticsearch (`ES_JAVA_OPTS: "-Xms512m -Xmx512m"`, memory limit `1.5Gi`).

#### 1.3.5 Configuración de Elasticsearch (índices)

Elasticsearch no requiere configuración adicional: Logstash nombra los índices automáticamente con `index => "quetxal-%{+YYYY.MM.dd}"`. Un Pod corriendo, un día = un índice.

Para verificar:

```bash
ES_POD=$(kubectl get pods -n quetxal-tv-prod -l app=elasticsearch -o jsonpath='{.items[0].metadata.name}')
kubectl port-forward -n quetxal-tv-prod $ES_POD 9200:9200 &
curl -sS 'http://localhost:9200/_cat/indices/quetxal-*?v&h=index,docs.count,store.size'
```

Salida esperada (sesión 5):

```
index                     docs.count  store.size
quetxal-2026.06.25        5576        2.3mb
quetxal-2026.06.26        1477        800kb
quetxal-2026.06.27        12264       5.1mb
quetxal-2026.06.28        9105        4.0mb
```

#### 1.3.6 Configuración de Kibana (Data View)

Kibana exige un **Data View** (antes llamado *index pattern*) para poder buscar sobre los índices. Sin él, todo `/api/data_views` devuelve 400.

**Fix aplicado en sesión 5:** el index system de Kibana (`.kibana_8.13.4`) tenía un conflicto entre alias y index físico que impedía la inicialización. Se limpiaron los `.kibana*`残留 en Elasticsearch y se creó el Data View vía API:

```bash
KI_POD=$(kubectl get pods -n quetxal-tv-prod -l app=kibana -o jsonpath='{.items[0].metadata.name}')
kubectl exec -n quetxal-tv-prod $KI_POD -c kibana -- \
  curl -sS -X POST 'http://localhost:5601/api/data_views/data_view' \
    -H 'kbn-xsrf: true' \
    -H 'Content-Type: application/json' \
    -d '{"data_view":{"id":"quetxal-logs","name":"Quetxal Logs","title":"quetxal-*","timeFieldName":"@timestamp"}}'
```

Resultado verificado:

```json
{"data_view":{"id":"quetxal-logs","name":"Quetxal Logs","title":"quetxal-*","timeFieldName":"@timestamp",...}}
```

> **Nota para producción:** la creación del Data View se debe hacer idempotente. La forma correcta es agregar un `Job` (no `initContainer`, porque bloquea el rollout de Kibana cuando se reinicia) al chart que corra una sola vez post-install. Esto queda pendiente de refactor.

<!-- CAPTURA: kibana-04-data-views.png -->
![Data View "Quetxal Logs" creado en Kibana, apuntando al patrón quetxal-* con timeField @timestamp](./imgs/kibana-04-data-views.png)

#### 1.3.7 Verificación de indexación de logs

Acceso a Kibana:

- URL: `https://kibana.35.202.160.234.nip.io/`
- Sección: **Discover** (menú hamburguesa → Analytics → Discover)
- Data View seleccionado: **Quetxal Logs**

**Vista general — Discover cargando logs de todos los servicios:**

<!-- CAPTURA: kibana-01-discover-overview.png -->
![Kibana Discover mostrando logs indexados de quetxal-* en los últimos 15 minutos, con campo @timestamp, service, message, status, duration_ms](./imgs/kibana-01-discover-overview.png)

**Logs transaccionales (api-gateway, auth, catalog):**

Búsqueda sugerida: `service:api-gateway AND status:[400 TO 599]` o `service:auth-service AND message:*login*`

<!-- CAPTURA: kibana-02-transactional-logs.png -->
![Kibana Discover filtrado por logs transaccionales del api-gateway mostrando requests HTTP con method, path, status y duration_ms](./imgs/kibana-02-transactional-logs.png)

**Logs de auditoría del sistema (cambios de credenciales, admin actions):**

Búsqueda sugerida: `kubernetes.labels.app_kubernetes_io_name:catalog-service AND message:*audit*` o filtrar por `event_type:audit` cuando se catalogue explícitamente.

<!-- CAPTURA: kibana-03-audit-logs.png -->
![Kibana Discover filtrado por logs de auditoría mostrando cambios de credenciales y acciones administrativas registradas por triggers PostgreSQL](./imgs/kibana-03-audit-logs.png)

#### Comandos útiles de troubleshooting

```bash
# ¿Filebeat está leyendo archivos?
kubectl logs -n quetxal-tv-prod -l app=filebeat --tail=20
# Buscar: "harvester.open_files: <N>"

# ¿Logstash está recibiendo y procesando?
kubectl logs -n quetxal-tv-prod -l app=logstash --since=10m | grep "Could not index" | wc -l
# Salida esperada: 0 (o muy bajo)

# ¿Elasticsearch tiene índices?
kubectl exec -n quetxal-tv-prod -l app=elasticsearch -c elasticsearch -- \
  curl -sS 'http://localhost:9200/_cat/indices/quetxal-*?v'

# ¿Kibana responde y ve el Data View?
KI_POD=$(kubectl get pods -n quetxal-tv-prod -l app=kibana -o jsonpath='{.items[0].metadata.name}')
kubectl exec -n quetxal-tv-prod $KI_POD -c kibana -- curl -sS 'http://localhost:5601/api/data_views' -H 'kbn-xsrf: true'
```

---

## 2. Prometheus + Grafana

### 2.1 ¿Qué es y cómo funciona?

| Componente | Rol |
|---|---|
| **Prometheus** | Base de datos de **series temporales** (TSDB) y servidor de **scraping activo**. Periódicamente hace `HTTP GET /metrics` a una lista de targets y almacena cada muestra. |
| **Grafana** | UI de visualización. Se conecta a Prometheus como datasource, evalúa consultas **PromQL** y dibuja series en paneles (time series, stat, gauge, table). |
| **Exporters** | Procesos que exponen un endpoint `/metrics` con texto plano en formato Prometheus. Convierten el estado interno de un sistema (kubelet, Node exporter, aplicación Go/Node) en series de tiempo. |
| **Alertmanager** | Recibe alertas que Prometheus evalúa (reglas PromQL con `for: ...`) y las enruta (email, Slack, PagerDuty). |

#### Modelo push vs pull

A diferencia de las pilas de logging (Filebeat push a Logstash), Prometheus opera en modo **pull**:

```mermaid
flowchart LR
    P[Prometheus<br/>scrape] -->|GET /metrics cada 15s| T[Target / Exporter<br/>:port/metrics]
    T -->|texto plano| P
    P -->|almacena series| DB[(TSDB local)]
    DB -->|evalúa reglas| AM[Alertmanager]
    DB -->|GET /api/v1/query?query=...| G[Grafana<br/>PromQL]
```

#### Características clave

- **Series temporales.** Cada métrica es una tupla `(nombre_métrica, labels, valor, timestamp)`. Los `labels` permiten cortar y agregar (ej.: `sum by (service) (...)`).
- **Pull, no push.** Prometheus decide cuándo scrapear. Si un target cae, Prometheus lo registra como `down` y lo refleja en `up{}`.
- **Discovery vía Kubernetes.** El Prometheus del cluster usa `kubernetes_sd_configs` con `role: pod` o `role: node` para descubrir targets automáticamente.
- **PromQL.** Lenguaje de consultas funcionales: `rate()`, `histogram_quantile()`, `sum by`, `label_replace`. Es el "SQL" de las métricas.
- **Retención configurable.** `--storage.tsdb.retention.time=15d` (definido en `values.yaml: monitoring.global.retention`).

### 2.2 Modelo de series temporales y scraping

#### Tipos de métricas Prometheus

| Tipo | Ejemplo | Uso |
|---|---|---|
| **Counter** | `http_requests_total{service="api-gateway",status="200"}` | Cuenta acumulada; siempre crece. Se usa `rate()` para obtener req/s. |
| **Gauge** | `node_memory_MemAvailable_bytes{instance="..."}` | Valor instantáneo. CPU%, memoria, temperatura. |
| **Histogram** | `http_request_duration_seconds_bucket{le="0.1"}` | Distribución de latencias. `histogram_quantile(0.95, ...)` da p95. |
| **Summary** | `http_request_duration_seconds{quantile="0.95"}` | Como Histogram pero calculado en el cliente. |

#### Anotaciones Prometheus en los Deployments

Los microservicios exponen `/metrics` cuando el Deployment incluye las anotaciones correctas:

```yaml
# deployment/kubernetes/charts/<servicio>/templates/deployment.yaml
metadata:
  annotations:
    prometheus.io/scrape: "true"
    prometheus.io/port: "3000"      # puerto HTTP del servicio
    prometheus.io/path: "/metrics"  # endpoint (api-gateway usa /api/metrics)
```

Y deben definirse en `values.yaml`:

```yaml
global:
  metrics:
    enabled: true
    path: /metrics
    scheme: http
```

### 2.3 Configuración paso a paso

#### 2.3.1 Habilitar monitoring en el chart

`deployment/kubernetes/values-test.yaml`:

```yaml
monitoring:
  enabled: true
  grafana:
    ingress:
      enabled: true
      host: "grafana.35.202.160.234.nip.io"
      tlsEnabled: true
```

#### 2.3.2 Métricas de aplicación (quetxal-services)

Los microservicios exponen `/metrics` mediante el módulo `prom-client` (Node.js) o `prometheus/client_golang` (Go):

- **Node.js (NestJS):** `src/api-gateway/src/metrics.ts` registra contadores e histogramas; `main.ts` monta `GET /api/metrics` que los serializa en texto Prometheus.
- **Go:** `promhttp.Handler()` se monta en el puerto HTTP del servicio.
- **Python (recomendación-service):** `prometheus_client.start_http_server(port)`.

Las anotaciones `prometheus.io/port` y `prometheus.io/path` son **obligatorias** y deben coincidir con el puerto real. Bug de sesión 4: los subcharts no recibían la variable `port`, así que se hardcodeó por servicio:

```yaml
# en cada subchart/deployment.yaml
annotations:
  prometheus.io/scrape: "true"
  prometheus.io/port: "3000"           # 3003 catalog, 3007 history, etc.
  prometheus.io/path: "/metrics"       # api-gateway usa "/api/metrics"
```

> **Importante:** las anotaciones deben ser hermanas de `labels:`, no hijas. Sintaxis YAML:

```yaml
metadata:
  labels:           # ← hermano
    app: api-gateway
  annotations:      # ← hermano (no dentro de labels)
    prometheus.io/scrape: "true"
```

#### 2.3.3 Exporters desplegados

| Exporter | Tipo de Pod | Métricas que expone | Series clave |
|---|---|---|---|
| **Node Exporter** | DaemonSet (1 pod por nodo) | Estado del nodo: CPU, memoria, disco, red, filesystem | `node_cpu_seconds_total`, `node_memory_MemAvailable_bytes`, `node_network_receive_bytes_total` |
| **kube-state-metrics** | Deployment (1 pod) | Estado de objetos K8s: deployments, pods, replicasets | `kube_pod_info`, `kube_pod_container_info`, `kube_deployment_status_replicas` |
| **cAdvisor (built-in kubelet)** | integrado en kubelet | Métricas por container: CPU, memoria RSS, network por pod | `container_cpu_usage_seconds_total`, `container_memory_rss` |
| **Quetxal services** | cada microservicio expone `/metrics` | Métricas custom de la app: requests por servicio, latencias, errores | `http_requests_total`, `http_request_duration_seconds` |

**Node Exporter** corre como DaemonSet con `hostNetwork: true`, montando `/proc`, `/sys` y `/` del nodo. Esto le permite leer las métricas del kernel que describen el uso de recursos del host.

#### 2.3.4 Configuración de Prometheus (scrape jobs)

`deployment/kubernetes/charts/monitoring/charts/prometheus/templates/prometheus.yaml` define los `scrape_configs`. Cada job descubre sus targets automáticamente:

```yaml
scrape_configs:
  # Microservicios: descubiertos por anotación
  - job_name: 'quetxal-services'
    kubernetes_sd_configs:
      - role: pod
    relabel_configs:
      - source_labels: [__meta_kubernetes_pod_annotation_prometheus_io_scrape]
        action: keep
        regex: "true"
      - source_labels: [__meta_kubernetes_pod_ip, __meta_kubernetes_pod_annotation_prometheus_io_port]
        separator: ':'
        target_label: __address__
        regex: (.+):(\d+)
        replacement: $1:$2
        action: replace
      - source_labels: [__meta_kubernetes_pod_annotation_prometheus_io_path]
        action: replace
        target_label: __metrics_path__
        regex: (.+)
      - source_labels: [__meta_kubernetes_namespace]
        target_label: namespace
      - source_labels: [__meta_kubernetes_pod_name]
        target_label: pod

  # Node Exporter: descubierto por label en pods del DaemonSet
  - job_name: 'node-exporter'
    kubernetes_sd_configs:
      - role: pod
    relabel_configs:
      - source_labels: [__meta_kubernetes_pod_label_app]
        action: keep
        regex: node-exporter
      - source_labels: [__meta_kubernetes_pod_ip]
        action: replace
        target_label: __address__
        regex: (.+)
        replacement: $1:9100

  # cAdvisor: scrape al kubelet vía API server proxy
  - job_name: 'kubernetes-cadvisor'
    kubernetes_sd_configs:
      - role: node
    scheme: https
    tls_config:
      ca_file: /var/run/secrets/kubernetes.io/serviceaccount/ca.crt
      insecure_skip_verify: true
    bearer_token_file: /var/run/secrets/kubernetes.io/serviceaccount/token
    relabel_configs:
      - target_label: __address__
        replacement: kubernetes.default.svc:443
      - source_labels: [__meta_kubernetes_node_name]
        regex: (.+)
        target_label: __metrics_path__
        replacement: /api/v1/nodes/${1}/proxy/metrics/cadvisor

  # kube-state-metrics: target estático
  - job_name: 'kube-state-metrics'
    static_configs:
      - targets: ['kube-state-metrics:8080']
```

**Fix crítico aplicado en sesión 5:** el job `kubernetes-nodes` original buscaba el Service de Node Exporter con `role: endpoints` y `__meta_kubernetes_service_label_app_kubernetes_io_name=node-exporter`. Pero el Service de Node Exporter no tiene ese label (solo `app=node-exporter`), por lo que **Node Exporter nunca fue scrapeado y todas las métricas `node_*` (CPU/memory/network a nivel de host) devolvían "no data"**.

**Fix:** se cambió el job a `role: pod` con `keep` por label `app=node-exporter` directamente en los pods. Ahora scrapea 2/2 nodos:

```
node-exporter  up  instance=10.10.0.3:9100
node-exporter  up  instance=10.10.0.6:9100
```

#### 2.3.5 Provisioning de Grafana (datasource + dashboard)

Grafana carga ConfigMaps montados en `/etc/grafana/provisioning/`:

**Datasource (`grafana-datasources` ConfigMap):**

```yaml
apiVersion: 1
datasources:
  - name: Prometheus
    type: prometheus
    access: proxy
    url: http://prometheus:9090
    isDefault: true
    editable: true
```

**Dashboard provider (`grafana-dashboards-config` ConfigMap):**

```yaml
apiVersion: 1
providers:
  - name: 'quetxal'
    orgId: 1
    folder: 'Quetxal'
    type: file
    disableDeletion: false
    updateIntervalSeconds: 30
    options:
      path: /var/lib/grafana/dashboards
```

**Dashboard JSON (`grafana-dashboards` ConfigMap):** un único dashboard `Quetxal - Platform Overview` con UID `quetxal-overview`, 2 variables (`namespace`, `service`) y 7 paneles:

| # | Panel | Tipo | Query PromQL |
|---|---|---|---|
| 1 | Cluster CPU (node-exporter) | time series | `100 - (avg by (instance) (rate(node_cpu_seconds_total{job="node-exporter", mode="idle"}[5m])) * 100)` |
| 2 | Cluster Memory Used (node-exporter) | time series | `(1 - (node_memory_MemAvailable_bytes{job="node-exporter"} / node_memory_MemTotal_bytes{job="node-exporter"})) * 100` |
| 3 | Cluster Network (node-exporter) | time series | `sum by (instance) (rate(node_network_receive_bytes_total{job="node-exporter", device!~"lo\|veth.*\|docker.*\|br-.*"}[5m]))` |
| 4 | Service Health | stat | `up{job="quetxal-services", namespace="$namespace"}` |
| 5 | Service CPU (cores) | time series | `sum by (container) (rate(container_cpu_usage_seconds_total{namespace="$namespace", pod=~"quetxal-.*", container!="", container!="POD"}[5m]))` |
| 6 | Service Memory (RSS) | time series | `sum by (container) (container_memory_rss{namespace="$namespace", pod=~"quetxal-.*", container!="", container!="POD"})` |
| 7 | Pods Running per Service | stat | `count by (container) (kube_pod_container_info{namespace="$namespace", container!="", container!="POD", pod=~"quetxal-.*"})` |

> **Nota sobre el `uid` del datasource:** Grafana 8.x+ asigna un UID aleatorio a cada datasource provisionado (en este caso `PBFA97CFB590B2093`). Si el dashboard lleva `uid: "prometheus"`, Grafana lanza `Datasource prometheus was not found`. El fix (sesión 5) es **omitir el `uid` en el panel-level `datasource`**, dejando solo `{"type": "prometheus"}`. Grafana resuelve por tipo + datasource default.

#### 2.3.6 Verificación de telemetría viva

**Panel 1 — Cluster CPU (node-exporter):**

<!-- CAPTURA: grafana-01-cluster-cpu.png -->
![Grafana panel 1: Cluster CPU, timeseries mostrando uso de CPU por nodo del cluster, eje Y 0-100%, eje X tiempo](./imgs/grafana-01-cluster-cpu.png)

**Panel 2 — Cluster Memory:**

<!-- CAPTURA: grafana-02-cluster-memory.png -->
![Grafana panel 2: Cluster Memory Used, timeseries mostrando porcentaje de memoria usada por nodo](./imgs/grafana-02-cluster-memory.png)

**Panel 3 — Cluster Network:**

<!-- CAPTURA: grafana-03-cluster-network.png -->
![Grafana panel 3: Cluster Network, timeseries con series RX y TX por nodo en bytes/s](./imgs/grafana-03-cluster-network.png)

**Panel 4 — Service Health:**

<!-- CAPTURA: grafana-04-service-health.png -->
![Grafana panel 4: Service Health, stat panel con estado UP/DOWN para cada microservicio de quetxal-tv-prod](./imgs/grafana-04-service-health.png)

**Panels 5 y 6 — CPU cores y Memory RSS por container:**

<!-- CAPTURA: grafana-05-service-cpu-rss.png -->
![Grafana panels 5 y 6: Service CPU cores y Service Memory RSS, timeseries por microservicio del namespace quetxal-tv-prod](./imgs/grafana-05-service-cpu-rss.png)

**Panel 7 — Pods running per service:**

<!-- CAPTURA: grafana-06-pods-running.png -->
![Grafana panel 7: Pods Running per Service, stat panel mostrando 1 pod por cada uno de los 12 containers (11 servicios + redis)](./imgs/grafana-06-pods-running.png)

**Prometheus targets (validación de scraping):**

<!-- CAPTURA: grafana-07-prometheus-targets.png -->
![Grafana Prometheus targets page mostrando todos los jobs up: quetxal-services (9 servicios), node-exporter (2 nodos), kube-state-metrics, kubernetes-cadvisor (2 nodos)](./imgs/grafana-07-prometheus-targets.png)

#### Comandos útiles de troubleshooting

```bash
# Listar targets de Prometheus
PROM=$(kubectl get pods -n quetxal-tv-prod -l app=prometheus -o jsonpath='{.items[0].metadata.name}')
kubectl exec -n quetxal-tv-prod $PROM -c prometheus -- \
  wget -qO- 'http://localhost:9090/api/v1/targets' | \
  python3 -c "import sys,json; d=json.load(sys.stdin); [print(t['labels'].get('job'), t['health']) for t in d['data']['activeTargets']]"

# Probar query PromQL directo en Prometheus
kubectl exec -n quetxal-tv-prod $PROM -c prometheus -- \
  wget -qO- --post-data='query=up{job="quetxal-services"}' \
  'http://localhost:9090/api/v1/query'

# Forzar reload de Prometheus cuando se edita el ConfigMap
kubectl exec -n quetxal-tv-prod $PROM -c prometheus -- \
  wget -qO- --post-data='' 'http://localhost:9090/-/reload'

# Verificar alertas activas
kubectl exec -n quetxal-tv-prod $PROM -c prometheus -- \
  wget -qO- 'http://localhost:9090/api/v1/alerts'
```

---

## 3. URLs externas de acceso

| Servicio | URL | Credenciales |
|---|---|---|
| Grafana | `https://grafana.35.202.160.234.nip.io/d/quetxal-overview/quetxal-platform-overview` | `admin / quetxal-admin` |
| Kibana | `https://kibana.35.202.160.234.nip.io/app/discover` | sin auth (single-tenant) |
| Prometheus (interno) | `kubectl port-forward -n quetxal-tv-prod svc/prometheus 9090:9090` luego `http://localhost:9090` | n/a |
| Quetxal API | `https://quetxal.35.202.160.234.nip.io/api/health` | según auth de la app |
