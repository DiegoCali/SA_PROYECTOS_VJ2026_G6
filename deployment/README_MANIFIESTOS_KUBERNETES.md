# 8. Manifiestos y Configuraciones de Objetos de Kubernetes

Esta seccion unifica la justificacion teorica y practica de los objetos Kubernetes usados por Quetxal TV. La base real del despliegue esta en `deployment/kubernetes`, donde se define un Helm Chart principal con subcharts para cada microservicio, `client`, `nginx-ingress`, `redis` y PostgreSQL.

Los ejemplos YAML incluidos son estructuras base derivadas de los templates del proyecto. No contienen credenciales explicitas; los valores sensibles se representan como placeholders o referencias a `Secret`.

## 8.1 Vision General del Chart Kubernetes

Quetxal TV se despliega en Kubernetes mediante Helm. El chart principal se encuentra en:

```text
deployment/kubernetes/
  Chart.yaml
  values.yaml
  templates/
    secrets.yaml
    redis-deployment.yaml
    redis-service.yaml
    cluster-issuer.yaml
  charts/
    api-gateway/
    auth-service/
    catalog-service/
    subscription-service/
    fx-service/
    history-service/
    notification-service/
    rating-service/
    client/
    nginx-ingress/
```

> Las bases de datos **ya no** se despliegan en este chart. Viven en la **db-vm** externa
> (Terraform + Ansible). La sección "Por que StatefulSet para PostgreSQL" más abajo se conserva
> como referencia histórica de la arquitectura previa.

Cada microservicio stateless usa la misma estructura base:

| Objeto | Funcion |
|---|---|
| `Deployment` | Ejecuta Pods replicados, define estrategia RollingUpdate, probes y recursos. |
| `Service` | Expone el Pod dentro del cluster con DNS interno estable. |
| `ConfigMap` | Inyecta configuracion no sensible como puertos, hosts internos y flags. |
| `Secret` | Inyecta credenciales o valores sensibles sin escribirlos directamente en el manifiesto. |
| `HorizontalPodAutoscaler` | Escala replicas segun CPU. |
| `PodDisruptionBudget` | Evita que todas las replicas queden indisponibles durante mantenimientos. |

## 8.2 Deployments: Replicas y Alta Disponibilidad

### Que se eligio

Los microservicios stateless (`api-gateway`, `auth-service`, `subscription-service`, `catalog-service`, `notification-service`, `rating-service`, `fx-service`, `history-service`) y el `client` se ejecutan como `Deployment`.

En `deployment/kubernetes/values.yaml` la mayoria de servicios tiene:

| Parametro | Valor base |
|---|---:|
| `replicaCount` | 2 |
| HPA minimo | 2 replicas |
| HPA maximo | 3 replicas |
| Target CPU | 70% |
| `maxSurge` | 1 |
| `maxUnavailable` | 0 |

### Por que se eligio

Un `Deployment` es el objeto correcto para servicios sin estado porque Kubernetes puede crear, reemplazar y reprogramar Pods sin perder datos. En Quetxal TV, el estado persistente vive en PostgreSQL o Redis, no dentro del contenedor de aplicacion.

La estrategia de 2 replicas base permite que, si un Pod falla o se actualiza, exista al menos otra replica atendiendo trafico. La configuracion `maxUnavailable: 0` evita bajar una replica antigua antes de que una nueva este lista, lo que sostiene disponibilidad durante despliegues.

### Para que sirve en Quetxal TV

Sirve para mantener disponibles los servicios criticos de streaming y negocio: autenticacion, catalogo, suscripciones, historial, calificaciones y API Gateway. Si una replica falla, Kubernetes la reemplaza; si aumenta la carga, el HPA puede subir hasta 3 replicas.

### Estructura base del manifiesto Deployment

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: quetxal-api-gateway
  labels:
    app: api-gateway
    component: backend
spec:
  replicas: 2
  selector:
    matchLabels:
      app: api-gateway
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 1
      maxUnavailable: 0
  template:
    metadata:
      labels:
        app: api-gateway
        component: backend
    spec:
      containers:
        - name: api-gateway
          image: dockerhub-user/api-gateway:version
          imagePullPolicy: IfNotPresent
          ports:
            - containerPort: 3000
              protocol: TCP
          envFrom:
            - configMapRef:
                name: quetxal-api-gateway-config
          env:
            - name: STORAGE_ENDPOINT
              valueFrom:
                secretKeyRef:
                  name: quetxal-secrets
                  key: storage-endpoint
            - name: STORAGE_ACCESS_KEY
              valueFrom:
                secretKeyRef:
                  name: quetxal-secrets
                  key: storage-access-key
            - name: STORAGE_SECRET_KEY
              valueFrom:
                secretKeyRef:
                  name: quetxal-secrets
                  key: storage-secret-key
          resources:
            requests:
              cpu: 100m
              memory: 128Mi
            limits:
              cpu: 500m
              memory: 512Mi
          readinessProbe:
            httpGet:
              path: /health
              port: 3000
            initialDelaySeconds: 10
            periodSeconds: 10
          livenessProbe:
            httpGet:
              path: /health
              port: 3000
            initialDelaySeconds: 15
            periodSeconds: 20
```

### HPA asociado

```yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: quetxal-api-gateway
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: quetxal-api-gateway
  minReplicas: 2
  maxReplicas: 3
  metrics:
    - type: Resource
      resource:
        name: cpu
        target:
          type: Utilization
          averageUtilization: 70
```

### PDB asociado

```yaml
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: quetxal-api-gateway
spec:
  minAvailable: 1
  selector:
    matchLabels:
      app: api-gateway
```

## 8.3 Services: ClusterIP vs NodePort vs LoadBalancer

### Que se eligio

Quetxal TV usa `Service` para dar un nombre DNS estable a cada conjunto de Pods. La seleccion por tipo es:

| Tipo de Service | Uso en el proyecto | Decision |
|---|---|---|
| `ClusterIP` | Microservicios, Redis, PostgreSQL y client interno | Usado para comunicacion interna gRPC/HTTP/TCP. |
| `NodePort` | Exposicion directa por puerto de nodo | No usado. |
| `LoadBalancer` | `nginx-ingress` | Usado solo como puerta de entrada externa. |

### Por que ClusterIP para microservicios

`ClusterIP` expone un servicio solo dentro del cluster. Es la opcion correcta para los microservicios porque el trafico interno no debe salir a Internet.

En Quetxal TV, el API Gateway llama por DNS interno a los servicios gRPC:

| Servicio destino | DNS interno | Puerto gRPC |
|---|---|---:|
| `auth-service` | `auth-service` | 50051 |
| `subscription-service` | `subscription-service` | 50052 |
| `catalog-service` | `catalog-service` | 50053 |
| `notification-service` | `notification-service` | 50054 |
| `rating-service` | `rating-service` | 50055 |
| `fx-service` | `fx-service` | 50056 |
| `history-service` | `history-service` | 50057 |

Tambien se usa `ClusterIP` para HTTP interno, health checks, Redis y PostgreSQL.

### Por que no NodePort

`NodePort` abre un puerto en cada nodo del cluster. No se eligio porque aumentaria la superficie de ataque y obligaria a exponer servicios internos individualmente. En una arquitectura con API Gateway e Ingress, los microservicios no necesitan puertos publicos por nodo.

### Por que LoadBalancer solo para Ingress

`LoadBalancer` crea un balanceador externo administrado por el proveedor cloud. Se usa solo en `nginx-ingress` para que exista una unica entrada publica al sistema. Desde ahi, el Ingress enruta `/` hacia `client` y `/api` hacia `api-gateway`.

### Para que sirve en Quetxal TV

El modelo evita exponer directamente `auth-service`, `catalog-service`, PostgreSQL o Redis. Solo el Ingress Controller recibe trafico externo; todo lo demas se descubre y consume por DNS interno del cluster.

### Estructura base Service ClusterIP para API Gateway

```yaml
apiVersion: v1
kind: Service
metadata:
  name: quetxal-api-gateway
  labels:
    app: api-gateway
    component: backend
spec:
  type: ClusterIP
  ports:
    - port: 3000
      targetPort: 3000
      protocol: TCP
      name: http
  selector:
    app: api-gateway
```

### Estructura base Service ClusterIP para microservicio gRPC/HTTP

```yaml
apiVersion: v1
kind: Service
metadata:
  name: quetxal-auth-service
  labels:
    app: auth-service
    component: backend
spec:
  type: ClusterIP
  ports:
    - port: 50051
      targetPort: 50051
      protocol: TCP
      name: grpc
    - port: 3000
      targetPort: 3000
      protocol: TCP
      name: http
  selector:
    app: auth-service
```

### Estructura base Service LoadBalancer para NGINX Ingress

```yaml
apiVersion: v1
kind: Service
metadata:
  name: quetxal-nginx-ingress
  labels:
    app: nginx-ingress
spec:
  type: LoadBalancer
  ports:
    - port: 80
      targetPort: 80
      protocol: TCP
      name: http
    - port: 443
      targetPort: 443
      protocol: TCP
      name: https
  selector:
    app: nginx-ingress
```

### Estructura base Ingress

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: quetxal-ingress
  annotations:
    nginx.ingress.kubernetes.io/rewrite-target: /
spec:
  ingressClassName: nginx
  tls:
    - hosts:
        - quetxal.example.com
      secretName: quetxal-tls
  rules:
    - host: quetxal.example.com
      http:
        paths:
          - path: /api
            pathType: Prefix
            backend:
              service:
                name: quetxal-api-gateway
                port:
                  number: 3000
          - path: /
            pathType: Prefix
            backend:
              service:
                name: quetxal-client
                port:
                  number: 80
```

## 8.4 ConfigMaps: Variables No Sensibles

### Que se eligio

Los `ConfigMap` almacenan configuracion no sensible: puertos, nombres de hosts internos, flags de habilitacion, rutas de health check, origenes CORS y parametros operativos sin secretos.

Ejemplos en `deployment/kubernetes/values.yaml`:

| Variable | Uso |
|---|---|
| `AUTH_SERVICE_HOST` | Host interno del auth-service. |
| `AUTH_SERVICE_PORT` | Puerto gRPC de auth-service. |
| `CATALOG_SERVICE_HOST` | Host interno del catalog-service. |
| `HTTP_PORT` | Puerto HTTP del servicio. |
| `GRPC_PORT` | Puerto gRPC del servicio. |
| `REDIS_HOST` | Host interno de Redis para fx-service. |
| `CACHE_TTL` | TTL corto de cache de tasas de cambio. |

### Por que se eligio

Separar configuracion no sensible del contenedor permite usar la misma imagen Docker en varios ambientes. Cambia el `ConfigMap`, no la imagen. Esto facilita promocionar una version desde staging hasta produccion sin reconstruirla.

### Para que sirve en Quetxal TV

Permite que el API Gateway conozca los hosts internos de los servicios gRPC y que cada microservicio reciba sus puertos, nombres de base de datos, flags y parametros operativos desde Kubernetes.

### Estructura base ConfigMap

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: quetxal-api-gateway-config
  labels:
    app: api-gateway
    component: backend
data:
  AUTH_SERVICE_HOST: "auth-service"
  AUTH_SERVICE_PORT: "50051"
  SUBSCRIPTION_SERVICE_HOST: "subscription-service"
  SUBSCRIPTION_SERVICE_PORT: "50052"
  CATALOG_SERVICE_HOST: "catalog-service"
  CATALOG_SERVICE_PORT: "50053"
  RATING_SERVICE_HOST: "rating-service"
  RATING_SERVICE_PORT: "50055"
  FX_SERVICE_HOST: "fx-service"
  FX_SERVICE_PORT: "50056"
  HISTORY_SERVICE_HOST: "history-service"
  HISTORY_SERVICE_PORT: "50057"
  HTTP_PORT: "3000"
  CORS_ALLOWED_ORIGINS: "*"
```

### Inyeccion en el Pod

```yaml
envFrom:
  - configMapRef:
      name: quetxal-api-gateway-config
```

## 8.5 Secrets: Credenciales y Strings Sensibles

### Que se eligio

Los `Secret` almacenan valores sensibles usados por los Pods. En el chart principal existe `quetxal-secrets`, que centraliza credenciales y parametros privados.

Valores sensibles administrados:

| Clave | Uso |
|---|---|
| `jwt-secret` | Firma de tokens JWT. |
| `smtp-user` | Usuario SMTP para correos. |
| `smtp-password` | Password SMTP. |
| `storage-endpoint` | Endpoint del almacenamiento compatible con Cloud Storage. |
| `storage-region` | Region del almacenamiento. |
| `storage-access-key` | Access key de Cloud Storage/MinIO. |
| `storage-secret-key` | Secret key de Cloud Storage/MinIO. |
| `storage-bucket` | Bucket de archivos multimedia. |
| `storage-public-base-url` | URL publica base para media. |

### Por que se eligio

Los secretos no deben estar escritos en imagenes Docker, repositorios ni ConfigMaps. `Secret` permite inyectarlos en tiempo de despliegue y mantener los manifiestos sin credenciales explicitas.

En produccion, esos valores se entregan desde GitHub Actions con GitHub Secrets y Helm `--set`, o desde un gestor externo equivalente.

### Para que sirve en Quetxal TV

Protege credenciales de bases PostgreSQL, JWT, SMTP y almacenamiento multimedia. El API Gateway usa credenciales de Cloud Storage para subir posters, backdrops y videos; los servicios con persistencia usan la credencial de PostgreSQL sin exponerla en el YAML.

### Estructura base Secret sin credenciales reales

```yaml
apiVersion: v1
kind: Secret
metadata:
  name: quetxal-secrets
  labels:
    app: quetxal-tv
type: Opaque
stringData:
  jwt-secret: "<JWT_SECRET>"
  smtp-user: "<SMTP_USER>"
  smtp-password: "<SMTP_PASSWORD>"
  storage-endpoint: "<STORAGE_ENDPOINT>"
  storage-region: "<STORAGE_REGION>"
  storage-access-key: "<STORAGE_ACCESS_KEY>"
  storage-secret-key: "<STORAGE_SECRET_KEY>"
  storage-bucket: "<STORAGE_BUCKET>"
  storage-public-base-url: "<STORAGE_PUBLIC_BASE_URL>"
  storage-force-path-style: "true"
  storage-max-upload-bytes: "629145600"
```

## 8.6 Inyeccion de Strings de Conexion a PostgreSQL

### Patron usado

Cada microservicio con datos tiene su propia base PostgreSQL. La configuracion no sensible se coloca en `ConfigMap`, mientras que el password se obtiene desde `Secret`.

Ejemplo para `auth-service` (el host apunta al contenedor Postgres de la db-vm, no a un Service de K8s):

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: quetxal-auth-service-config
data:
  DB_HOST: "auth-db"
  DB_PORT: "5432"
  DB_USER: "postgres"
  DB_NAME: "auth_service_db"
  GRPC_HOST: "0.0.0.0"
  GRPC_PORT: "50051"
  HTTP_PORT: "3000"
```

```yaml
envFrom:
  - configMapRef:
      name: quetxal-auth-service-config
  - secretRef:
      name: quetxal-auth-db-conn
```

Para servicios que usan `DATABASE_URL`, se mantiene el mismo principio: la cadena puede armarse en runtime usando variables no sensibles del `ConfigMap` y el password del `Secret`, o inyectarse desde un `Secret` completo sin escribir el valor real en el manifiesto.

```yaml
env:
  - name: DATABASE_URL
    valueFrom:
      secretKeyRef:
        name: quetxal-secrets
        key: history-database-url
```

## 8.7 Inyeccion de Configuracion para Cloud Storage

### Patron usado

El API Gateway recibe archivos multimedia desde rutas administrativas y los publica mediante `StorageService`. Para esto necesita configuracion y credenciales de almacenamiento compatible con Cloud Storage.

Las credenciales se inyectan desde `Secret`:

```yaml
env:
  - name: STORAGE_ENDPOINT
    valueFrom:
      secretKeyRef:
        name: quetxal-secrets
        key: storage-endpoint
  - name: STORAGE_REGION
    valueFrom:
      secretKeyRef:
        name: quetxal-secrets
        key: storage-region
  - name: STORAGE_ACCESS_KEY
    valueFrom:
      secretKeyRef:
        name: quetxal-secrets
        key: storage-access-key
  - name: STORAGE_SECRET_KEY
    valueFrom:
      secretKeyRef:
        name: quetxal-secrets
        key: storage-secret-key
  - name: STORAGE_BUCKET
    valueFrom:
      secretKeyRef:
        name: quetxal-secrets
        key: storage-bucket
  - name: STORAGE_PUBLIC_BASE_URL
    valueFrom:
      secretKeyRef:
        name: quetxal-secrets
        key: storage-public-base-url
```

Este patron permite usar GCS, MinIO u otro backend compatible sin modificar la imagen del API Gateway. Solo cambia la configuracion inyectada en el despliegue.

## 8.8 StatefulSets para PostgreSQL

Aunque el enunciado se centra en `Deployment`, `Service`, `ConfigMap` y `Secret`, Quetxal TV usa `StatefulSet` para PostgreSQL porque las bases de datos requieren identidad estable y almacenamiento persistente.

### Por que StatefulSet y no Deployment para PostgreSQL

Un `Deployment` es adecuado para cargas stateless. PostgreSQL necesita volumen persistente y una identidad estable para evitar perdida o mezcla de datos. Por eso cada base se define como `StatefulSet` con un PVC propio.

### Estructura base StatefulSet PostgreSQL

```yaml
apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: auth-service-db
  labels:
    app: auth-service-db
    component: database
spec:
  serviceName: auth-service-db
  replicas: 1
  selector:
    matchLabels:
      app: auth-service-db
  template:
    metadata:
      labels:
        app: auth-service-db
        component: database
    spec:
      containers:
        - name: postgresql
          image: postgres:15-alpine
          ports:
            - containerPort: 5432
              protocol: TCP
          env:
            - name: POSTGRES_DB
              value: auth_service_db
            - name: POSTGRES_PASSWORD
              valueFrom:
                secretKeyRef:
                  name: quetxal-postgresql-secret
                  key: postgresql-password
          resources:
            requests:
              cpu: 100m
              memory: 256Mi
            limits:
              cpu: 500m
              memory: 512Mi
          volumeMounts:
            - name: data
              mountPath: /var/lib/postgresql/data
  volumeClaimTemplates:
    - metadata:
        name: data
      spec:
        accessModes:
          - ReadWriteOnce
        resources:
          requests:
            storage: 5Gi
```

## 8.9 Resumen de Decisiones

| Componente | Decision | Justificacion practica |
|---|---|---|
| `Deployment` | Usado para microservicios, client, Redis e Ingress Controller | Permite replicas, RollingUpdate, probes y reemplazo automatico de Pods. |
| `StatefulSet` | Usado para PostgreSQL | Mantiene identidad estable y volumen persistente por base de datos. |
| `ClusterIP` | Usado para servicios internos | Descubrimiento DNS interno para gRPC, HTTP, Redis y PostgreSQL. |
| `NodePort` | No usado | Evita exponer puertos de nodos y reduce superficie de ataque. |
| `LoadBalancer` | Usado solo en `nginx-ingress` | Expone una unica entrada publica al sistema. |
| `ConfigMap` | Configuracion no sensible | Permite cambiar hosts, puertos y flags sin reconstruir imagenes. |
| `Secret` | Credenciales y strings sensibles | Evita hardcoding de passwords, JWT, SMTP y Cloud Storage. |
| `CronJob` | Mantenimiento de `auth-service` | Ejecuta la purga programada de cuentas inactivas sin exponer endpoints. |
| `HPA` | 2 a 3 replicas segun CPU | Escalamiento horizontal controlado en un cluster de 3 nodos. |
| `PDB` | `minAvailable: 1` | Evita indisponibilidad total durante mantenimientos o evicciones. |

### CronJob de depuracion de usuarios

El manifiesto `deployment/kubernetes/charts/auth-service/templates/cronjob-cleanup.yaml` define un `CronJob` para auditar y purgar cuentas inactivas desde el dominio correcto: `auth-service`. El job reutiliza la imagen del servicio y ejecuta:

```yaml
command:
  - node
  - dist/maintenance/run-inactive-user-cleanup.js
```

La tarea se agenda con `*/5 * * * *` para facilitar la calificacion. Toma `DB_HOST`, `DB_PORT`, `DB_USER` y `DB_NAME` desde el `ConfigMap`, `DB_PASSWORD` desde `Secret`, y controla la politica con `AUTH_CLEANUP_INACTIVE_DAYS`, `AUTH_CLEANUP_BATCH_SIZE` y `AUTH_CLEANUP_DRY_RUN`. El script solo invoca la función `purgar_usuarios_inactivos`; la selección y eliminación viven dentro de PostgreSQL.

La politica de concurrencia es `Forbid`, por lo que Kubernetes no inicia una segunda purga si la ejecucion anterior sigue activa.

## 8.10 Flujo de Red Resultante

```text
Internet
  -> Service LoadBalancer: quetxal-nginx-ingress
  -> Ingress: quetxal-ingress
     -> /    -> Service ClusterIP: quetxal-client:80
     -> /api -> Service ClusterIP: quetxal-api-gateway:3000
                  -> Service ClusterIP: auth-service:50051
                  -> Service ClusterIP: subscription-service:50052
                  -> Service ClusterIP: catalog-service:50053
                  -> Service ClusterIP: notification-service:50054
                  -> Service ClusterIP: rating-service:50055
                  -> Service ClusterIP: fx-service:50056
                  -> Service ClusterIP: history-service:50057
                  -> Service ClusterIP: redis:6379
                  -> Service ClusterIP: *-service-db:5432-5437
```

Con esta configuracion, Kubernetes resuelve la comunicacion interna mediante DNS de `Service`, el Ingress concentra la exposicion externa y los datos sensibles se inyectan en tiempo de despliegue sin quedar escritos en los manifiestos.
