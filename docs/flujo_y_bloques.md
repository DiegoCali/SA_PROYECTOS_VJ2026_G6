# Diagrama de Flujo CI/CD y Diagrama de Arquitectura/Bloques

## 1. Diagrama de flujo del pipeline CI/CD

```mermaid
flowchart TD
    Push["Push / PR a GitHub"]
    Push --> Branch{"¿Qué rama?"}

    Branch -->|"PR a main"| TestsOnly["Solo validación:<br/>test-node + test-python + test-go"]
    TestsOnly --> EndPR(["Fin: sin build ni deploy"])

    Branch -->|"develop"| TestNode
    Branch -->|"release-*"| TestNode

    subgraph Tests["Fase de Pruebas (paralelo)"]
        TestNode["test-node (matrix)<br/>api-gateway, catalog-service,<br/>fx-service, notification-service,<br/>subscription-service<br/>jest --coverage"]
        TestPython["test-python<br/>rating-service<br/>pytest --cov"]
        TestGo["test-go<br/>history-service<br/>go test -coverprofile"]
    end

    TestNode --> Coverage
    TestPython --> Coverage
    TestGo --> Coverage

    Coverage{"Validar:<br/>todos los tests pasan<br/>Y cobertura ≥ 75%"}
    Coverage -->|"No"| Abort(["Pipeline ABORTADO<br/>(rojo)<br/>No hay build ni deploy"])
    Coverage -->|"Sí"| BranchBuild{"¿Qué rama?"}

    BranchBuild -->|"develop"| BuildDev["Build & Push<br/>Auth GCP (WIF)<br/>9 imágenes → Artifact Registry<br/>tag: SHA del commit"]
    BranchBuild -->|"release-*"| Version["Extraer versión semántica<br/>de release-X.Y.Z → vX.Y.Z"]

    Version --> Backup{"¿Existen StatefulSets<br/>PostgreSQL en GKE?"}
    Backup -->|"Sí"| RunBackup["Backup automático<br/>pg_dump de las 6 BDs<br/>(auth, subscription, catalog,<br/>rating, history, notification)"]
    Backup -->|"No"| SkipBackup["Skip backup<br/>(primer deploy)"]
    RunBackup --> BuildRelease
    SkipBackup --> BuildRelease

    BuildRelease["Build & Push<br/>9 imágenes → Artifact Registry<br/>tags: vX.Y.Z + latest"]

    BuildDev --> DeployVM3
    subgraph DeployStaging["Deploy Staging (develop → VMs)"]
        DeployVM3["Deploy VM3 (Data)<br/>SCP compose + DDL<br/>docker compose pull && up -d"]
        DeployVM3 --> DeployVM2["Deploy VM2 (Business)<br/>SCP compose<br/>docker compose pull && up -d"]
        DeployVM2 --> DeployVM1["Deploy VM1 (Presentation)<br/>SCP compose<br/>docker compose pull && up -d"]
        DeployVM1 --> HealthCheck["Health check<br/>curl API Gateway + Frontend"]
    end

    BuildRelease --> DeployGKE
    subgraph DeployProd["Deploy Producción (release → Kubernetes)"]
        DeployGKE["helm upgrade --install<br/>--atomic --timeout 10m --wait<br/>namespace: quetxal-tv-prod"]
        DeployGKE --> RolloutCheck{"¿Rollout exitoso?<br/>(11 deployments)"}
        RolloutCheck -->|"No"| AutoRollback(["Rollback automático<br/>(Helm --atomic)"])
        RolloutCheck -->|"Sí"| ProdLive(["Producción actualizada"])
    end

    HealthCheck --> EndDev(["Fin: staging actualizado"])
```

### Justificación del diseño del pipeline

- **Tests paralelos por stack tecnológico (`test-node`, `test-python`, `test-go`):** cada microservicio corre con su propio runtime (Node, Python, Go), por lo que aislar los jobs permite paralelismo real en GitHub Actions y feedback más rápido — un fallo en `history-service` no bloquea ni retrasa la validación de los servicios Node.
- **Gate de cobertura ≥75% como condición dura:** `build-push` declara `needs: [test-node, test-python, test-go]`, así que si cualquier job de pruebas falla (tests rotos o cobertura insuficiente), GitHub Actions nunca ejecuta el build ni el deploy. Esto evita publicar imágenes Docker con código no validado.
- **Backup de bases de datos antes del build/deploy en `release`:** el job `backup` corre antes de `build-push` y `deploy-gke`. La razón es proteger los datos productivos *antes* de que un `helm upgrade` pueda introducir cambios de esquema o un rollout fallido — siempre hay un punto de restauración fresco previo a tocar producción.
- **Autenticación vía Workload Identity Federation (WIF), no JSON keys:** se evita almacenar credenciales de larga duración como secretos de GitHub; el token OIDC de GitHub Actions se intercambia dinámicamente por credenciales temporales de GCP, reduciendo la superficie de ataque.
- **Versionado semántico solo en `release`, tag mutable (`SHA`) en `develop`:** las imágenes de `develop` se identifican por el SHA del commit porque staging cambia constantemente y no necesita trazabilidad de versión formal. Las imágenes de `release` se etiquetan con `vX.Y.Z` (inmutable) — necesario para poder hacer rollback a una versión específica en producción.
- **`helm upgrade --atomic --wait`:** si el rollout falla o no alcanza estado `Ready` dentro del timeout, Helm revierte automáticamente al release anterior. Esto garantiza que producción nunca queda en un estado intermedio roto.
- **Bifurcación `develop` → VMs vs `release` → Kubernetes:** `develop` se despliega a 3 VMs simples vía SSH/SCP porque es un entorno de staging de bajo costo y rápido de iterar, sin necesidad de orquestación. `release` se despliega a GKE porque producción requiere auto-escalado (HPA), tolerancia a fallos (PDB, múltiples réplicas), rollback automático y balanceo de carga — capacidades que Kubernetes provee de forma nativa y que un despliegue manual en VMs no ofrece.
- **Orden de deploy en VMs (VM3 → VM2 → VM1):** la capa de Datos debe estar lista antes que la de Negocio (que depende de las BDs), y esta a su vez antes que la de Presentación (que depende de los microservicios). El mismo principio de dependencia aplica implícitamente en GKE vía `kubectl rollout status` tras el Helm upgrade.

---

## 2. Diagrama de arquitectura de alto nivel / bloques

```mermaid
graph TB
    Repo["GitHub<br/>push develop / release-*"] --> Actions["GitHub Actions"]
    Actions -.->|"WIF (OIDC)"| GAR

    subgraph GCP["Google Cloud Platform"]
        direction TB
        GAR[("Artifact Registry<br/>9 imágenes · SHA / vX.Y.Z / latest")]
        GAR -->|"release-*"| Ingress
        GAR -->|"develop (SSH/SCP)"| VM1Client

        subgraph GKE["GKE Producción · sa-proyectos · ns quetxal-tv-prod"]
            direction TB
            Ingress["nginx-ingress<br/>:80 / :443 (TLS)"] --> Client["client<br/>:80"]
            Ingress --> Gateway["api-gateway<br/>:3000"]
            Client -.-> Gateway

            subgraph GKESvc["Microservicios (gRPC)"]
                direction LR
                Auth["auth-service<br/>:50051"]
                Sub["subscription-service<br/>:50052"]
                Catalog["catalog-service<br/>:50053"]
                History["history-service<br/>:50057"]
                Notif["notification-service<br/>:50054"]
                Rating["rating-service<br/>:50055"]
                Fx["fx-service<br/>:50056"]
            end
            Gateway --> Auth & Sub & Catalog & History & Notif & Rating & Fx
            Sub -.->|"gRPC"| Notif
            Auth -.->|"gRPC"| Notif
            History -.->|"gRPC"| Catalog

            subgraph GKEData["Datos"]
                direction LR
                AuthDB[("auth_db<br/>:5432")]
                SubDB[("subscription_db<br/>:5432")]
                CatDB[("catalog_db<br/>:5432")]
                HistDB[("history_db<br/>:5432")]
                NotifDB[("notification_db<br/>:5432")]
                RatingDB[("rating_db<br/>:5432")]
                Redis[("redis<br/>:6379")]
            end
            Auth --> AuthDB
            Sub --> SubDB
            Catalog --> CatDB
            History --> HistDB
            Notif --> NotifDB
            Rating --> RatingDB
            Fx --> Redis
        end

        Gateway -.->|"upload media (S3-interop)"| GCS[("Google Cloud Storage<br/>bucket quetxal-media")]

        subgraph VMs["VMs Staging (GCE) · rama develop"]
            direction TB
            subgraph VM1box["VM1 · Presentation"]
                VM1Client["client<br/>:80"] --> VM1Gw["api-gateway<br/>:3000"]
            end

            subgraph VM2box["VM2 · Business"]
                direction LR
                VM2Auth["auth-service<br/>:50051"]
                VM2Sub["subscription-service<br/>:50052"]
                VM2Cat["catalog-service<br/>:50053"]
                VM2Hist["history-service<br/>:50057"]
                VM2Notif["notification-service<br/>:50054"]
                VM2Rating["rating-service<br/>:50055"]
                VM2Fx["fx-service<br/>:50056"]
            end
            VM1Gw --> VM2Auth & VM2Sub & VM2Cat & VM2Hist & VM2Rating & VM2Fx

            subgraph VM3box["VM3 · Data"]
                direction LR
                VM3AuthDB[("auth_db<br/>:5432")]
                VM3SubDB[("subscription_db<br/>:5433")]
                VM3CatDB[("catalog_db<br/>:5434")]
                VM3HistDB[("history_db<br/>:5436")]
                VM3NotifDB[("notification_db<br/>:5437")]
                VM3RatingDB[("rating_db<br/>:5435")]
                VM3Redis[("redis<br/>:6379")]
                VM3Minio[("MinIO<br/>:9000/:9001<br/>(≈GCS local)")]
            end
            VM2Auth --> VM3AuthDB
            VM2Sub --> VM3SubDB
            VM2Cat --> VM3CatDB
            VM2Hist --> VM3HistDB
            VM2Notif --> VM3NotifDB
            VM2Rating --> VM3RatingDB
            VM2Fx --> VM3Redis
            VM1Gw -.->|"upload"| VM3Minio
        end
    end
```

### Notas de la arquitectura

- El **API Gateway** es el único punto de entrada HTTP; todo el tráfico hacia los microservicios viaja por **gRPC** interno, nunca expuesto directamente al cliente.
- Cada microservicio (excepto `fx-service`) tiene su **propia base de datos PostgreSQL aislada** (`auth_db`, `subscription_db`, `catalog_db`, `history_db`, `notification_db`, `rating_db`) — sin acceso cruzado entre servicios, cumpliendo el principio de independencia de datos en microservicios. **Las 6 bases de datos incluyen triggers y tablas de auditoría** que registran automáticamente cada `INSERT`/`UPDATE` relevante (ej. `catalog-service` audita cambios de estado de publicación de contenido y mantiene una bitácora transaccional genérica vía `trg_registrar_auditoria_transaccional_catalogo`).
- `fx-service` es el único servicio con una dependencia de **cache (Redis)** en lugar de base de datos relacional, usada para no saturar la API externa de tasas de cambio.
- La subida de archivos multimedia (posters, backdrops, videos) ocurre directamente entre el **API Gateway** y **Google Cloud Storage** mediante el endpoint S3-compatible de GCS; `catalog-service` nunca maneja binarios, solo persiste las URLs públicas resultantes. En staging (VMs), **MinIO** cumple ese mismo rol como sustituto local de GCS.
- El pipeline de CI/CD es el "puente físico" entre el código y la infraestructura: ambos entornos (GKE de producción y las VMs de staging) consumen las mismas imágenes desde el mismo Artifact Registry, diferenciándose solo por el mecanismo de despliegue (Helm vs SSH/SCP) según la rama de origen.
- **Los puertos de las 6 bases de datos difieren entre GKE y staging.** En GKE todas usan `:5432` porque cada una tiene su propio `Service` de Kubernetes con nombre DNS distinto (`auth-service-db`, `catalog-service-db`, etc.), así que no hay colisión de puertos. En las VMs de staging las 6 instancias comparten un solo host Docker (VM3), por lo que sí necesitan puertos distintos (5432-5437) para coexistir. La inicialización de datos también difiere: en GKE el DDL se monta automáticamente vía `ConfigMap` desde el propio Helm chart; en VM3 se copia explícitamente por SCP durante el pipeline.
