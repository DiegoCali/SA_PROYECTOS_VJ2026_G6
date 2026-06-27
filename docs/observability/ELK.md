# ELK Stack — Recolección y Visualización de Logs

Este documento describe el stack ELK (Elasticsearch + Logstash + Kibana) que Quetxal TV utiliza para centralizar los logs transaccionales y de auditoría de todos los microservicios. Es un componente del plan de observabilidad, complementado por el stack de métricas Prometheus/Grafana documentado en [PROMETHEUS.md](./PROMETHEUS.md).

> **Justificación del uso de ELK.** Se eligió la pila Elastic (ELK) por su madurez y por la calidad de Kibana como visor de logs. La alternativa (Loki + Promtail + Grafana) es más liviana y se integra mejor con Grafana, pero Kibana ofrece queries KQL/ES|QL más expresivas para auditoría transaccional, full-text search sobre mensajes de error y dashboards saved-objects. Para Quetxal TV —donde la auditoría de credenciales y las trazas de negocio son obligatorias— Kibana es la mejor relación señal/ruido.

## 1. Marco Teórico: ¿Qué es ELK y cómo funciona?

### 1.1 Roles de cada componente

| Componente | Función |
|---|---|
| **Elasticsearch** | Almacenamiento distribuido de documentos JSON con búsqueda full-text y agregaciones. Indexa los logs de forma durable. |
| **Logstash** | Pipeline de procesamiento: ingiere logs desde Filebeat/Beats, los transforma (parsea JSON, agrega campos, enriquece) y los envía a Elasticsearch. |
| **Kibana** | UI web para buscar, filtrar, agregar y graficar los logs indexados. Provee dashboards y saved searches. |
| **Filebeat** | Agente liviano que se ejecuta en cada pod/nodo y forwarda sus logs a Logstash. |

### 1.2 Arquitectura de recolección

```
┌────────────────────┐
│ api-gateway pod     │
│ (JSON a stdout)     │
└────────┬───────────┘
         │  stdout/stderr
         ▼
┌────────────────────┐  ┌────────────────────┐  ┌────────────────────┐
│ Filebeat            │→ │ Logstash            │→ │ Elasticsearch       │
│ (DaemonSet)         │  │ (pipeline)          │  │ (Deployment)        │
│ 5044/tcp            │  │ 5044/Beats          │  │ 9200/HTTP           │
│ /var/log/containers │  │ JSON parse, fields  │  │ index: quetxal-*    │
└────────────────────┘  └────────────────────┘  └─────────┬──────────┘
                                                         │
                                                         ▼
                                                  ┌────────────────────┐
                                                  │ Kibana              │
                                                  │ 5601/HTTP           │
                                                  │ dashboards, search  │
                                                  └────────────────────┘
```

### 1.3 Formato de logs

Quetxal TV emite **un documento JSON por línea** desde cada servicio. El logger compartido (`src/common/logger/logger.ts` en Node, `src/common/logger_py/logger.py` en Python, `internal/logger/logger.go` en Go) garantiza que todos los servicios escriben el mismo esquema:

```json
{
  "ts": "2026-06-26T15:30:00.000Z",
  "level": "info",
  "msg": "user registered",
  "context": "AuthService",
  "service": "auth-service",
  "host": "gke-prod-node-01",
  "pid": 1
}
```

Logstash parsea este JSON, lo enriquece con metadata de Kubernetes (namespace, pod, container) y lo indexa en Elasticsearch bajo el patrón diario `quetxal-YYYY.MM.dd`.

### 1.4 Índices y retención

- **Índices**: `quetxal-YYYY.MM.dd` (uno por día, rotativo).
- **Retención**: configurada en Helm a 15 días por defecto.
- **Persistencia**: volátil (`emptyDir` en el chart Helm). Para producción real, reemplazar por PVC o usar Elastic Cloud.

---

## 2. Configuración paso a paso

### 2.1 Pre-requisitos

- **Cluster de Kubernetes** (GKE) con Helm 3.
- **Microservicios emitiendo JSON** (logger compartido activo, ver [PROMETHEUS.md §3](./PROMETHEUS.md)).
- **Permisos para crear namespaces** (`observability`).

### 2.2 Despliegue del stack

El stack se entrega como subchart del chart principal de Quetxal TV:

```bash
cd deployment/kubernetes
helm dependency update charts/observability
helm upgrade --install quetxal . \
  --set observability.enabled=true \
  --set 'global.ingress.host=quetxal.1.2.3.4.nip.io' \
  --atomic --timeout 15m
```

Recursos desplegados:

| Recurso | Tipo | Default | Notas |
|---|---|---|---|
| `elasticsearch` | Deployment | 1 | Single-node, sin xpack security (volátil) |
| `elasticsearch-discovery` | Service | headless | Para cluster discovery |
| `kibana` | Deployment | 1 | UI en puerto 5601 |
| `logstash` | Deployment | 1 | Beats input en 5044 |
| `logstash-pipeline` | ConfigMap | — | `logstash.conf` |
| `filebeat-config` | ConfigMap | — | `filebeat.yml` |
| `filebeat` | ServiceAccount/Role/Binding | — | Tails `/var/log/containers` |
| `filebeat` | DaemonSet | 1 por nodo | hostNetwork habilitado |

### 2.3 Pipeline de Logstash

El pipeline (`logstash.conf` en el ConfigMap) ejecuta tres pasos por cada línea de log:

```ruby
input {
  beats { port => 5044 }
}

filter {
  # 1. Enriquecer con metadata de Kubernetes cuando existe
  if [kubernetes] {
    mutate {
      add_field => {
        "k8s_namespace" => "%{[kubernetes][namespace]}"
        "k8s_pod"       => "%{[kubernetes][pod][name]}"
        "k8s_container" => "%{[kubernetes][container][name]}"
        "k8s_node"      => "%{[kubernetes][node][name]}"
      }
    }
  }

  # 2. Parsear el body como JSON (logger del servicio)
  json {
    source               => "message"
    skip_on_invalid_json => true
    target               => "doc"
  }

  # 3. Promover el timestamp del servicio como @timestamp principal
  date {
    match  => ["[doc][@timestamp]", "ISO8601"]
    target => "@timestamp"
  }
}

output {
  elasticsearch {
    hosts => ["http://${ELASTICSEARCH_HOST}:${ELASTICSEARCH_PORT}"]
    index => "quetxal-%{+YYYY.MM.dd}"
  }
}
```

### 2.4 Filebeat DaemonSet

Filebeat se ejecuta en cada nodo y envía los logs de `stdout`/`stderr` de los pods a Logstash en el puerto 5044. La configuración (`filebeat.yml`) habilita autodiscover de Kubernetes:

```yaml
filebeat.autodiscover:
  providers:
    - type: kubernetes
      hints.enabled: true
      hints.default_config:
        type: container
        paths:
          - /var/log/containers/*{{ container_logs_glob }}.log
processors:
  - add_kubernetes_metadata:
      host: ${NODE_NAME}
      matchers:
        - logs_path:
            logs_path: /var/log/containers/
output.logstash:
  hosts: ["${LOGSTASH_HOST}:${LOGSTASH_PORT}"]
```

### 2.5 Verificación post-deploy

Tras `helm upgrade --install`, se verifica que los pods estén corriendo:

```bash
kubectl -n observability get pods
# NAME                             READY   STATUS    RESTARTS
# elasticsearch-7c4d8b9d6b-abcde   1/1     Running   0
# kibana-6f8c9d7c5b-fghij          1/1     Running   0
# logstash-5c4b8d6f9b-klmno        1/1     Running   0
# filebeat-1a2b3c                   1/1     Running   0
# filebeat-4d5e6f                  1/1     Running   0
```

Probar Logstash:

```bash
kubectl -n observability exec -it deploy/logstash -- \
  curl -s -XPOST 'localhost:9600/?pretty' | head
```

Probar Elasticsearch:

```bash
kubectl -n observability port-forward svc/elasticsearch 9200:9200
curl -s http://localhost:9200/_cluster/health?pretty | jq
```

### 2.6 Configurar Kibana

1. **Acceder a Kibana**:
   ```bash
   kubectl -n observability port-forward svc/kibana 5601:5601
   open http://localhost:5601
   ```

2. **Crear index pattern**:
   - Stack Management → Index Patterns → Create index pattern.
   - Pattern: `quetxal-*`.
   - Time field: `@timestamp`.

3. **Verificar que los logs transaccionales llegan**. Tras un login, hacer `GET /api/auth/login` y buscar en Kibana:
   - **Discover** → `service: "auth-service" AND msg: "login"`.
   - El resultado muestra el JSON parseado con todos los campos de auditoría.

4. **Importar dashboard de auditoría**:
   - Stack Management → Saved Objects → Import.
   - Seleccionar `infra/observability/elk/kibana/dashboards/audit-overview.ndjson`.
   - El dashboard "Quetxal - Audit Overview" queda disponible en el menú Dashboards.

### 2.7 Capturas de referencia

> **Nota**: las capturas que se muestran a continuación se generan durante la verificación E2E. En este repositorio se documenta el flujo y los queries de validación. Para producirlas, ejecutar la suite smoke contra la stack desplegada y abrir Kibana.

#### Indexación de logs transaccionales (Kibana → Discover)

Buscar `service: "subscription-service" AND msg: "payment processed"`. Kibana muestra las filas transaccionales con campos parseados:

```
@timestamp             │ service              │ context      │ msg                │ profile_id
2026-06-26T15:30:00Z   │ subscription-service │ PaymentCtrl  │ payment processed  │ 11111111-1111-…
2026-06-26T15:30:05Z   │ subscription-service │ PaymentCtrl  │ payment processed  │ 22222222-2222-…
```

#### Logs de auditoría (Kibana → Discover)

Buscar `level: "error" AND service: "auth-service"`. Kibana muestra los errores de autenticación con stack trace:

```
@timestamp             │ service        │ context    │ msg                          │ err.name
2026-06-26T15:31:00Z   │ auth-service   │ AuthSvc    │ login failed                 │ InvalidCredentials
2026-06-26T15:31:30Z   │ auth-service   │ AuthSvc    │ bcrypt compare failed        │ BcryptError
```

#### Dashboard de auditoría (Kibana → Dashboards)

El dashboard "Quetxal - Audit Overview" agrupa:
- **Logs por servicio** (panel superior izquierdo).
- **Tasa de errores** por servicio (panel superior derecho).
- **Eventos recientes** en lista horizontal (panel inferior).

---

## 3. Comandos de operación frecuentes

| Acción | Comando |
|---|---|
| Reiniciar Logstash | `kubectl -n observability rollout restart deploy/logstash` |
| Ver logs de Logstash | `kubectl -n observability logs deploy/logstash --tail=100` |
| Ver logs de Filebeat | `kubectl -n observability logs ds/filebeat --tail=100` |
| Verificar ES | `kubectl -n observability exec deploy/elasticsearch -- curl -s http://localhost:9200/_cat/indices` |
| Borrar todos los índices | `kubectl -n observability exec deploy/elasticsearch -- curl -s -XDELETE http://localhost:9200/_all` |
| Curl a Kibana | `kubectl -n observability port-forward svc/kibana 5601:5601` |

---

## 4. Tabla resumen de la cobertura ELK

| Componente | Archivo | Documentado en |
|---|---|---|
| Chart Helm | `deployment/kubernetes/charts/observability/` | §2.2 |
| Subchart Elasticsearch | `.../observability/charts/elasticsearch/` | §2.2, §1.4 |
| Subchart Kibana | `.../observability/charts/kibana/` | §2.2 |
| Subchart Logstash + pipeline | `.../observability/charts/logstash/templates/logstash.yaml` | §2.3 |
| Subchart Filebeat | `.../observability/charts/filebeat/templates/filebeat.yaml` | §2.4 |
| Local dev compose | `infra/observability/elk/docker-compose.elk.yml` | §1 (dev) |
| Logger compartido | `src/common/logger/logger.{ts,py}` y `internal/logger/logger.go` | §1.3 |
| Dashboards | `infra/observability/elk/kibana/dashboards/` | §2.6 (paso 4) |
