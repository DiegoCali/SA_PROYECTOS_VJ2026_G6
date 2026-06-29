# Diagrama de Flujo CI/CD y Diagrama de Arquitectura/Bloques

## 1. Diagrama de flujo del pipeline CI/CD

```mermaid
flowchart TD
    Push["Push / PR a GitHub"]
    Push --> Trigger{"¿Disparador?"}

    Trigger -->|"PR → main<br/>o workflow_dispatch"| TestsGate
    Trigger -->|"push → release-*"| Version
    Trigger -->|"workflow_dispatch<br/>(load-test.yml)"| LT

    subgraph CI["ci.yml"]
        TestsGate["Inicio tests"]

        subgraph Tests["Fase de Pruebas (paralelo)"]
            TestNode["test-node · matrix 7 servicios<br/>api-gateway · auth-service · catalog-service<br/>fx-service · notification-service<br/>subscription-service · watch-party-service<br/>jest --coverage"]
            TestPython["test-python · matrix 2 servicios<br/>rating-service · recommendation-service<br/>pytest --cov"]
            TestGo["test-go<br/>history-service<br/>go test -coverprofile"]
        end

        TestsGate --> TestNode & TestPython & TestGo
        TestNode & TestPython & TestGo --> CovSummary["coverage-summary<br/>todos los jobs deben pasar<br/>cobertura ≥ 75%"]

        CovSummary -->|"Falla"| Abort(["ABORTADO<br/>(sin build ni deploy)"])
        CovSummary -->|"OK · PR o run_deploy=false"| EndPR(["Fin: validación OK<br/>sin build ni deploy"])
        CovSummary -->|"OK · run_deploy=true"| BuildDev["build-push · 11 servicios<br/>→ DockerHub<br/>tags: SHA · develop"]

        BuildDev --> DL

        subgraph DeployStaging["deploy-local — self-hosted runner"]
            DL["docker compose pull && up -d"]
            DL --> HC["health check<br/>localhost:3000 · localhost:80"]
            HC --> Smoke["smoke tests (pytest)<br/>reports/smoke/"]
        end
    end

    Smoke --> EndDev(["Staging actualizado"])

    subgraph LoadTest["load-test.yml — Locust"]
        LT["workflow_dispatch<br/>inputs: target · users · spawn_rate · run_time · env"]
        LT --> LocustRun["Locust headless<br/>100 users · spawn 10/s · 3 min<br/>catalog · auth · fx · rating · history<br/>runner: ubuntu-latest ó self-hosted (prod)"]
        LocustRun --> LoadArtifacts(["Artifacts · retención 14d<br/>load-report.html · load_stats.csv<br/>load_failures.csv · stats_history.csv"])
    end

    subgraph CDRelease["cd-release.yml"]
        Version["version<br/>release-X.Y.Z → X.Y.Z"]
        Version --> BuildProd["build-push · 11 servicios · Auth GCP WIF<br/>→ Artifact Registry<br/>us-central1-docker.pkg.dev/.../quetxal<br/>tags: X.Y.Z · latest"]

        BuildProd --> DeployGKE

        subgraph ProdDeploy["deploy-gke — GKE · namespace quetxal-tv-prod"]
            DeployGKE["helm upgrade --install<br/>--rollback-on-failure --timeout 2m30s --wait<br/>monitoring.enabled=true · observability.enabled=true"]
            DeployGKE --> VerPods["kubectl wait --for=condition=ready pod"]
            VerPods --> Rollout["kubectl rollout status<br/>× 13 deployments"]
            Rollout -->|"Falla"| Rollback(["Rollback automático (Helm)"])
            Rollout -->|"OK"| ProdLive(["Producción actualizada"])
        end
    end
```

### Justificación del diseño del pipeline

- **Tests paralelos por stack tecnológico (`test-node`, `test-python`, `test-go`):** cada microservicio corre con su propio runtime (Node, Python, Go), por lo que aislar los jobs permite paralelismo real en GitHub Actions y feedback más rápido — un fallo en `history-service` no bloquea ni retrasa la validación de los servicios Node.
- **`coverage-summary` como gate explícito:** el job `build-push` declara `needs: [coverage-summary]`, así que si cualquier job de pruebas falla (tests rotos o cobertura < 75%), GitHub Actions nunca ejecuta el build ni el deploy. Esto evita publicar imágenes Docker con código no validado.
- **Dos workflows separados (`ci.yml` y `cd-release.yml`):** `ci.yml` cubre PR + deploy de staging vía `workflow_dispatch`; `cd-release.yml` se dispara exclusivamente en push a `release-*` y maneja el ciclo de producción completo (versionado, build, Helm upgrade). Separarlos evita que una ejecución de staging accidentalmente toque producción.
- **`ci.yml` → DockerHub, `cd-release.yml` → Artifact Registry:** las imágenes de staging usan DockerHub (sin credenciales GCP, más simple para el runner local). Las imágenes de producción van a GCP Artifact Registry autenticadas vía Workload Identity Federation — sin JSON keys almacenados como secretos.
- **Autenticación vía Workload Identity Federation (WIF), no JSON keys:** el token OIDC de GitHub Actions se intercambia dinámicamente por credenciales temporales de GCP, reduciendo la superficie de ataque.
- **Deploy staging → self-hosted runner con `docker compose`:** staging corre en un único runner (no VMs separadas) usando `docker compose`, que es suficiente para validar el comportamiento inter-servicio antes de producción. Es más barato y rápido de iterar que orquestación completa.
- **Versionado semántico solo en `release-*`:** las imágenes de staging se identifican por SHA del commit porque staging cambia constantemente. Las de producción usan `X.Y.Z` (inmutable) — necesario para poder hacer rollback a una versión específica.
- **`helm upgrade --rollback-on-failure --wait`:** si el rollout falla o no alcanza estado `Ready` dentro del timeout, Helm revierte automáticamente al release anterior. Esto garantiza que producción nunca queda en un estado intermedio roto.
- **13 deployments verificados en rollout:** el job `verify-deployment` hace `kubectl rollout status` sobre los 13 Deployments del chart (9 microservicios + client + api-gateway + 2 Redis), garantizando que todos estén `Ready` antes de marcar el pipeline como exitoso.
- **`monitoring.enabled=true` y `observability.enabled=true` en deploy de producción:** el Helm upgrade activa los subchart de Prometheus/Grafana (namespace `monitoring`) y la pila ELK con Filebeat (namespace `observability`), que se despliegan junto con los microservicios en el mismo cluster.
- **`load-test.yml` — pruebas de carga con Locust (`workflow_dispatch`):** workflow independiente disparado manualmente desde GitHub UI con parámetros configurables: URL destino, usuarios concurrentes, spawn rate, duración y entorno (`local`|`prod`). Ejecuta Locust en modo headless simulando 100 usuarios que ejercen los endpoints críticos: navegación de catálogo, tasas FX, planes de suscripción, autenticación, rating e historial. El runner cambia automáticamente a `self-hosted` cuando el entorno es producción. Genera artefactos HTML y CSV con retención de 14 días: stats totales, failures, historial de latencia.

---

## 2. Diagrama de arquitectura de alto nivel / bloques

![alt text](./diagramas/arquitectura_de_alto_nivel.svg)

### Notas de la arquitectura

- El **API Gateway** es el único punto de entrada HTTP; todo el tráfico hacia los microservicios viaja por **gRPC** interno, nunca expuesto directamente al cliente.
- Las **bases de datos PostgreSQL 15 son externas al cluster GKE**: viven en una VM dedicada (`db-vm`) aprovisionada con Terraform, en la IP interna `10.30.0.10:5432`. Cada microservicio tiene su propia base de datos aislada (`auth_db`, `subscription_db`, `catalog_db`, `history_db`, `notification_db`, `rating_db`) — sin acceso cruzado entre servicios. **Las 6 bases de datos incluyen triggers y tablas de auditoría** que registran automáticamente cada `INSERT`/`UPDATE` relevante.
- `fx-service` usa un **Redis compartido** (dentro del cluster) como cache de tasas de cambio para no saturar la API externa. `watch-party-service` usa un **Redis dedicado** (`watch-party-redis`) para el estado de salas de co-visualización (TTL de 6 horas por sala).
- `recommendation-service` es **stateless**: no escribe en ninguna BD; agrega datos de `history-service`, `rating-service` y `catalog-service` vía gRPC.
- **Watch Party usa WebSocket (Socket.IO):** el cliente abre una conexión Socket.IO al namespace `/watch-party` del API Gateway (ruta `/socket.io` en el Ingress, con `proxy-read-timeout: 3600` y HTTP/1.1 para el upgrade WebSocket). El API Gateway actúa como bridge: recibe eventos del cliente por Socket.IO (`party:create`, `party:join`, `host:playback`, etc.) y los traduce a llamadas gRPC hacia `watch-party-service`; los eventos de sala (`party:sync`, `party:closed`, `party:member-joined/left`) regresan al Gateway por un gRPC server-streaming (`SubscribeEvents`) y se reenvían a los clientes conectados por Socket.IO.
- La subida de archivos multimedia ocurre directamente entre el **API Gateway** y **Google Cloud Storage** (endpoint S3-compatible); `catalog-service` nunca maneja binarios, solo persiste las URLs resultantes.
- **Monitoring** (Prometheus · Grafana · Alertmanager · kube-state-metrics · node-exporter) y **Observability** (Filebeat → Logstash → Elasticsearch → Kibana) se despliegan en el mismo cluster GKE como subcharts de Helm, en namespaces separados (`monitoring` y `observability`), independientes del namespace de microservicios.
- En **staging** (self-hosted runner), el deploy es `docker compose` — sin orquestación Kubernetes. Las imágenes vienen de DockerHub (tageadas con SHA de commit) y el almacenamiento de media usa **MinIO** como sustituto local de GCS. Producción usa GCP Artifact Registry (tags semánticos `X.Y.Z`) y GCS real.
- **Las bases de datos en GKE se acceden de forma externa al cluster:** los microservicios se conectan a la `db-vm` en la IP interna `10.30.0.10:5432` — no corren dentro de Kubernetes. En staging, cada microservicio tiene su propio contenedor PostgreSQL dentro del mismo `docker compose`, accedido por nombre de servicio (e.g. `auth-service-db:5432`).
- **Google Cloud Storage — 3 buckets:** `quetxal-media` (archivos multimedia, endpoint S3-compatible usado por el API Gateway), `quetxal-db-backups` (backups `pg_dump` con retención de 30 días, subidos desde la db-vm por cron) y `quetxal-tfstate` (estado remoto de Terraform, backend GCS).
- **Infraestructura como Código (IaC) — ejecución única, previa al CI/CD:** Terraform provisiona la base de GCP (VPC, subnets, NAT, firewall, db-vm GCE, GKE cluster, GCS buckets, IP estática de Ingress). Ansible configura el software sobre esa infraestructura (PostgreSQL ×6 + DDL + scripts de backup en la db-vm; nginx-ingress + cert-manager vía Helm en GKE).
