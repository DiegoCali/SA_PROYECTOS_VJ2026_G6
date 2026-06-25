# Cómo agregar un nuevo servicio al deploy Kubernetes (release)

Tutorial para integrar un nuevo microservicio en el chart de Helm `deployment/kubernetes/` y en los workflows de release. El deploy se gatilla con push a `release-*` y aplica `helm upgrade --atomic` en GKE.

---

## Prerrequisitos

- El servicio existe en `src/<svc>/` con `Dockerfile`, `.env.example` y opcionalmente `ddl/init.sql`.
- `helm` instalado localmente (validable con `helm version --short`).
- `helm-diff` plugin instalado (opcional, para diff antes de aplicar).
- Acceso al cluster GKE y al namespace `quetxal-tv-prod` para validar (`kubectl get pods -n quetxal-tv-prod`).

---

## Diagrama de decisión

```
            ┌──────────────────────────────────────┐
            │ ¿Qué tipo de servicio es el nuevo?  │
            └─────────────┬────────────────────────┘
                          │
   ┌──────────────────────┼──────────────────────┐
   │                      │                      │
   ▼                      ▼                      ▼
frontend             backend                gateway
nginx                (microservicio)         HTTP
(UI web)                                       (BFF)
   │                      │                      │
   │                      ├──► usa Postgres? ─► variante "backend con DB"
   │                      ├──► usa Redis?    ─► variante "backend con cache"
   │                      └──► usa SMTP?     ─► (sumar a backend con DB)
   │
   └──► variante "frontend"

¿Usa storage S3-compatible? → sumar a "gateway"
¿Necesita un secret nuevo (no existente)? → ver "Secret nuevo" abajo
```

Reglas rápidas:

| Si tu servicio… | Variante |
|---|---|
| Sirve HTML/JS al navegador | frontend |
| Consume Postgres | backend con DB |
| Consume Redis | backend con cache |
| Sirve API HTTP centralizada con storage | gateway |
| No encaja en ninguna | backend puro stateless (similar a backend con cache, sin Redis) |

---

## Estructura de archivos a crear

Para cada servicio nuevo hay que crear un subchart con esta estructura (dentro de `deployment/kubernetes/charts/<svc>/`):

```
<svc>/
  Chart.yaml
  templates/
    configmap.yaml
    deployment.yaml
    hpa.yaml
    pdb.yaml
    service.yaml
```

Los nombres de archivo son obligatorios y en minúsculas.

---

## Snippets por variante

> Reemplaza `<svc>` por el nombre del servicio (ej. `payment-service`, `auth-service`). Reemplaza `<grpc-port>` y `<http-port>` por los puertos del contenedor. Para front/gateway reemplaza `<port>` por el único puerto HTTP.

### `Chart.yaml` (idéntico para todas las variantes)

```yaml
apiVersion: v2
name: <svc>
description: Quetxal TV <svc>
type: application
version: 2.0.0
appVersion: "2.0.0"
```

### Variante 1: backend con DB (caso `auth-service` / `catalog-service`)

#### `templates/configmap.yaml`

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: {{ .Release.Name }}-<svc>-config
  labels:
    app: <svc>
    component: backend
data:
  {{- range $key, $value := .Values.env }}
  {{ $key }}: {{ $value | quote }}
  {{- end }}
```

#### `templates/deployment.yaml`

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{ .Release.Name }}-<svc>
  labels:
    app: <svc>
    component: backend
spec:
  replicas: {{ .Values.replicaCount }}
  selector:
    matchLabels:
      app: <svc>
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 1
      maxUnavailable: 0
  template:
    metadata:
      labels:
        app: <svc>
        component: backend
    spec:
      containers:
        - name: <svc>
          image: "{{ .Values.global.image.repository }}/<svc>:{{ .Values.global.image.tag | default .Chart.AppVersion }}"
          imagePullPolicy: {{ .Values.global.image.pullPolicy }}
          ports:
            - containerPort: {{ .Values.service.grpcPort }}
              protocol: TCP
            - containerPort: {{ .Values.service.httpPort }}
              protocol: TCP
          envFrom:
            - configMapRef:
                name: {{ .Release.Name }}-<svc>-config
          env:
            - name: DB_PASSWORD
              valueFrom:
                secretKeyRef:
                  name: quetxal-secrets
                  key: db-password
            {{- if .Values.useSmtp }}
            - name: SMTP_USER
              valueFrom:
                secretKeyRef:
                  name: quetxal-secrets
                  key: smtp-user
            - name: SMTP_PASSWORD
              valueFrom:
                secretKeyRef:
                  name: quetxal-secrets
                  key: smtp-password
            {{- end }}
          resources:
            {{- toYaml .Values.resources | nindent 12 }}
          readinessProbe:
            httpGet:
              path: {{ .Values.healthCheck.path }}
              port: {{ .Values.healthCheck.port }}
            initialDelaySeconds: 10
            periodSeconds: 10
          livenessProbe:
            httpGet:
              path: {{ .Values.healthCheck.path }}
              port: {{ .Values.healthCheck.port }}
            initialDelaySeconds: 15
            periodSeconds: 20
```

> El bloque `{{- if .Values.useSmtp }}` es opcional. Si el servicio no usa SMTP, borra el bloque y no declares `useSmtp` en values.yaml.

#### `templates/hpa.yaml`

```yaml
{{- if .Values.hpa.enabled }}
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: {{ .Release.Name }}-<svc>
  labels:
    app: <svc>
    component: backend
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: {{ .Release.Name }}-<svc>
  minReplicas: {{ .Values.hpa.minReplicas }}
  maxReplicas: {{ .Values.hpa.maxReplicas }}
  metrics:
    - type: Resource
      resource:
        name: cpu
        target:
          type: Utilization
          averageUtilization: {{ .Values.hpa.targetCPU }}
{{- end }}
```

#### `templates/pdb.yaml`

```yaml
{{- if .Values.pdb.enabled }}
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: {{ .Release.Name }}-<svc>
  labels:
    app: <svc>
    component: backend
spec:
  minAvailable: {{ .Values.pdb.minAvailable }}
  selector:
    matchLabels:
      app: <svc>
{{- end }}
```

#### `templates/service.yaml`

```yaml
apiVersion: v1
kind: Service
metadata:
  name: <svc>
  labels:
    app: <svc>
    component: backend
spec:
  type: ClusterIP
  ports:
    - port: {{ .Values.service.grpcPort }}
      targetPort: {{ .Values.service.grpcPort }}
      protocol: TCP
      name: grpc
    - port: {{ .Values.service.httpPort }}
      targetPort: {{ .Values.service.httpPort }}
      protocol: TCP
      name: http
  selector:
    app: <svc>
```

### Variante 2: backend con cache Redis (caso `fx-service`)

Mismo esqueleto que la variante 1, **sin** los `secretKeyRef` de `DB_PASSWORD` ni SMTP. En el `deployment.yaml`, el `env:` queda sólo con overrides que no requieren secret (ej. `REDIS_HOST=redis`). Si el servicio necesita su Redis dedicado, declarar el Service `redis-<svc>` por separado o reusar el `redis` global; en este repo todos los servicios usan el `redis` compartido.

Para un Redis dedicado, agregar un Service adicional en `templates/redis-<svc>-service.yaml` y referenciarlo con `REDIS_HOST=redis-<svc>`.

### Variante 3: frontend nginx (caso `client`)

#### `templates/configmap.yaml` — idéntico a la variante 1, pero con `component: frontend`

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: {{ .Release.Name }}-<svc>-config
  labels:
    app: <svc>
    component: frontend
data:
  {{- range $key, $value := .Values.env }}
  {{ $key }}: {{ $value | quote }}
  {{- end }}
```

#### `templates/deployment.yaml`

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{ .Release.Name }}-<svc>
  labels:
    app: <svc>
    component: frontend
spec:
  replicas: {{ .Values.replicaCount }}
  selector:
    matchLabels:
      app: <svc>
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 1
      maxUnavailable: 0
  template:
    metadata:
      labels:
        app: <svc>
        component: frontend
    spec:
      containers:
        - name: <svc>
          image: {{ .Values.global.image.repository }}/<svc>:{{ .Values.global.image.tag | default .Chart.AppVersion }}
          imagePullPolicy: {{ .Values.global.image.pullPolicy }}
          ports:
            - containerPort: {{ .Values.service.port }}
              protocol: TCP
          envFrom:
            - configMapRef:
                name: {{ .Release.Name }}-<svc>-config
          resources:
            {{- toYaml .Values.resources | nindent 12 }}
          readinessProbe:
            httpGet:
              path: {{ .Values.healthCheck.path }}
              port: {{ .Values.healthCheck.port }}
            initialDelaySeconds: 10
            periodSeconds: 10
          livenessProbe:
            httpGet:
              path: {{ .Values.healthCheck.path }}
              port: {{ .Values.healthCheck.port }}
            initialDelaySeconds: 15
            periodSeconds: 20
```

#### `templates/service.yaml` — un solo puerto

```yaml
apiVersion: v1
kind: Service
metadata:
  name: <svc>
  labels:
    app: <svc>
    component: frontend
spec:
  type: ClusterIP
  ports:
    - port: {{ .Values.service.port }}
      targetPort: {{ .Values.service.port }}
      protocol: TCP
      name: http
  selector:
    app: <svc>
```

`hpa.yaml` y `pdb.yaml` idénticos a la variante 1 (con `component: frontend` en los labels).

### Variante 4: gateway HTTP con storage (caso `api-gateway`)

Es la variante 1 sin DB. El `deployment.yaml` reemplaza los `secretKeyRef` de `DB_PASSWORD` por los de `STORAGE_*`:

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
            - name: STORAGE_FORCE_PATH_STYLE
              valueFrom:
                secretKeyRef:
                  name: quetxal-secrets
                  key: storage-force-path-style
            - name: STORAGE_MAX_UPLOAD_BYTES
              valueFrom:
                secretKeyRef:
                  name: quetxal-secrets
                  key: storage-max-upload-bytes
```

`service.yaml` con un solo puerto (`http`) en lugar de `grpc`+`http`. Labels `component: backend`.

---

## Archivos a modificar (siempre, en cualquier variante)

### 1. `deployment/kubernetes/Chart.yaml`

Agregar la dependencia en el bloque `dependencies:` (orden alfabético no es crítico; respeta el orden actual):

```yaml
dependencies:
  # ... los existentes ...
  - name: <svc>
    version: 2.0.0
    condition: <svc>.enabled
```

### 2. `deployment/kubernetes/values.yaml`

Agregar el bloque del nuevo servicio (mantén el orden de los existentes). Para **backend con DB**:

```yaml
<svc>:
  enabled: true
  replicaCount: 2
  image:
    repository: ""
    tag: ""
  service:
    type: ClusterIP
    grpcPort: <grpc-port>
    httpPort: <http-port>
  resources:
    requests:
      cpu: 100m
      memory: 128Mi
    limits:
      cpu: 500m
      memory: 512Mi
  healthCheck:
    path: /health
    port: <http-port>
  env:
    DB_HOST: <svc>-db
    DB_PORT: "5432"
    DB_USER: postgres
    DB_NAME: <svc>_db
    GRPC_HOST: 0.0.0.0
    GRPC_PORT: "<grpc-port>"
    HTTP_PORT: "<http-port>"
    # otros *_SERVICE_HOST=..., *_SERVICE_PORT=...
  hpa:
    enabled: true
    minReplicas: 2
    maxReplicas: 3
    targetCPU: 70
  pdb:
    enabled: true
    minAvailable: 1
  useSmtp: false   # true si usaste el bloque SMTP en el deployment
```

Para **backend con cache** (sin DB): omitir `DB_*` y `useSmtp`. Mantener `env` con sólo los overrides necesarios (`REDIS_HOST`, `GRPC_*`, `HTTP_*`).

Para **frontend**:

```yaml
<svc>:
  enabled: true
  replicaCount: 2
  image:
    repository: ""
    tag: ""
  service:
    type: ClusterIP
    port: <port>
  resources:
    requests:
      cpu: 50m
      memory: 64Mi
    limits:
      cpu: 200m
      memory: 256Mi
  healthCheck:
    path: /
    port: <port>
  env:
    API_GATEWAY_UPSTREAM: http://api-gateway:3000
  hpa:
    enabled: true
    minReplicas: 2
    maxReplicas: 3
    targetCPU: 70
  pdb:
    enabled: true
    minAvailable: 1
```

Para **gateway con storage**: usar el esqueleto de backend con DB **eliminando** `DB_*` y `useSmtp`, agregando los `STORAGE_*` en el configmap vía `env: STORAGE_*: ""` (los secretos los inyecta el deployment via `secretKeyRef`).

---

## Si el servicio necesita base de datos

### 1. `deployment/kubernetes/charts/postgresql/values.yaml`

Agregar un entry en `databases:`:

```yaml
databases:
  # ... los existentes ...
  - name: <svc>-db
    port: 5432
    dbName: <svc>_db
```

### 2. Copiar el DDL (paso obligatorio)

El template `configmap-init.yaml` usa `{{ $.Files.Get (printf "ddl/%s/init.sql" $svcName) }}`, donde `$svcName` es el nombre de la DB con el sufijo `-db` removido. Por lo tanto, el DDL **debe** existir físicamente en:

```
deployment/kubernetes/charts/postgresql/ddl/<svc>/init.sql
```

`src/<svc>/ddl/init.sql` es la fuente, pero no se bind-mountea como en compose. Copia obligatoria:

```bash
mkdir -p deployment/kubernetes/charts/postgresql/ddl/<svc>
cp src/<svc>/ddl/init.sql deployment/kubernetes/charts/postgresql/ddl/<svc>/init.sql
```

> Si el archivo no existe, el ConfigMap `*-init` se crea con un valor vacío y el init container de Postgres no ejecuta DDL. La app fallará al arrancar.

---

## Si necesitas un secret nuevo (no existente en `quetxal-secrets`)

Sólo aplica si tu servicio requiere un secret que no es `db-password`, `jwt-secret`, `smtp-user`, `smtp-password` o cualquiera de los `storage-*`.

1. **`deployment/kubernetes/templates/secrets.yaml`**: agregar la key en `stringData`:
   ```yaml
   stringData:
     # ... existentes ...
     <new-key>: {{ .Values.global.secrets.<newSecret> | quote }}
   ```

2. **`deployment/kubernetes/values.yaml`** → `global.secrets`:
   ```yaml
   global:
     secrets:
       # ... existentes ...
       <newSecret>: ""
   ```

3. **`.github/workflows/cd-release.yml`** → agregar el `--set` correspondiente en el `helm upgrade`:
   ```yaml
   --set "global.secrets.<newSecret>=${{ secrets.<NEW_GITHUB_SECRET> }}"
   ```

4. **GitHub repo** → Settings → Secrets and variables → Actions → crear `<NEW_GITHUB_SECRET>` con el valor.

5. Si el nuevo servicio debe leerlo, en su `deployment.yaml`:
   ```yaml
           env:
             - name: <MI_ENV>
               valueFrom:
                 secretKeyRef:
                   name: quetxal-secrets
                   key: <new-key>
   ```

---

## CI/CD: agregar el servicio a los workflows

### `.github/workflows/ci.yml`

- En `test-node` (o `test-python` / `test-go` según el lenguaje del servicio): agregar `- <svc>` al `matrix.service`.
- En `build-push`: agregar `- <svc>` al `matrix.service` (mismo matrix del job de build).
- El job `deploy-local` no requiere cambios: el runner hace `docker compose pull && up -d` y todo lo declarado en el compose se levanta.

### `.github/workflows/cd-release.yml`

- En el `build-push` job: agregar `- <svc>` al `matrix.service`.
- El `deploy-gke` job no requiere cambios: `helm upgrade --atomic ./deployment/kubernetes` toma todo el chart actualizado.

### Si el servicio es un front con API URL fija en build

Hoy `client` no se construye con `VITE_API_GATEWAY_URL` (ver `cd-release.yml` job `build-push` — no hay `build-args`). Si tu front nuevo sí necesita la URL del api-gateway al **build time** (Vite fija `VITE_*` en el bundle), agregar `build-args` en ambos workflows al step `docker/build-push-action`:

```yaml
      - name: Build and push
        uses: docker/build-push-action@v5
        with:
          context: .
          file: src/<svc>/Dockerfile
          push: true
          tags: |
            ...
          build-args: |
            VITE_API_GATEWAY_URL=${{ vars.VITE_API_GATEWAY_URL }}
```

Y declarar la variable `VITE_API_GATEWAY_URL` en GitHub Variables (Settings → Variables) si aún no existe. Si el front usa runtime nginx env (como `client` actual con `API_GATEWAY_UPSTREAM`), no hace falta tocar el workflow.

---

## Convenciones de naming

- **Nombre del subchart y del Service**: `<svc>`. Sin sufijo `-service` (ej. el chart `auth-service` crea el Service `auth-service`).
- **Excepción**: `api-gateway` y `client` se llaman igual al subchart. No les pongas sufijo.
- **Deployment name**: `{{ .Release.Name }}-<svc>` (queda como `quetxal-tv-prod-<svc>` en release).
- **ConfigMap name**: `{{ .Release.Name }}-<svc>-config`.
- **Labels**: `app: <svc>`, `component: backend` (o `frontend` / `database` / `cache`).
- **DDL name en postgresql chart**: `<svc>-db` (Service), `dbName: <svc>_db` (DB dentro). El sufijo `-db` se quita para resolver el archivo DDL (`ddl/<svc>/init.sql`).
- **Puertos**: `service.grpcPort` y `service.httpPort` para backends; `service.port` (singular) para front/gateway.

---

## Checklist final

1. Crear subchart `deployment/kubernetes/charts/<svc>/` con los 5 templates según la variante.
2. Si tiene DB: editar `deployment/kubernetes/charts/postgresql/values.yaml` y copiar el DDL.
3. Editar `deployment/kubernetes/Chart.yaml` (agregar dependencia).
4. Editar `deployment/kubernetes/values.yaml` (agregar bloque del servicio).
5. Si el servicio es consumido por `api-gateway` u otros: agregar los `*_HOST`/`*_PORT` en el `env:` del consumidor en `values.yaml` (no en el deployment del gateway, no en su configmap; todo en values).
6. Si requiere secret nuevo: ver la sección correspondiente.
7. Editar `.github/workflows/ci.yml` y `.github/workflows/cd-release.yml` (matrix).
8. Si es un front con API URL en build: agregar `build-args` a ambos workflows.
9. Validar:
   ```bash
   helm lint deployment/kubernetes
   helm template quetxal ./deployment/kubernetes \
     --set global.secrets.dbPassword=foo \
     --set global.secrets.jwtSecret=bar \
     --set global.secrets.smtpUser=u --set global.secrets.smtpPassword=p \
     --set global.secrets.storageEndpoint=e --set global.secrets.storageAccessKey=a \
     --set global.secrets.storageSecretKey=s --set global.secrets.storagePublicBaseUrl=b \
     --set global.image.tag=test | head -200
   ```
   Comprobar que el render incluye los recursos del nuevo servicio (`<svc>`, opcionalmente `<svc>-db`, HPA, PDB, ConfigMap, Service).
10. Si tienes `helm-diff`:
    ```bash
    helm diff upgrade quetxal ./deployment/kubernetes \
      --set global.secrets.dbPassword=... (todas las --set) \
      --kube-context <tu-contexto-gke> \
      --namespace quetxal-tv-prod
    ```
11. Push a una rama `release-*` para gatillar el CD real, o pedir a un revisor que haga el merge.

---

## Rollback

- **Si sólo agregaste el chart sin tocar los existentes**: `git revert` del merge, push a la misma rama. `helm upgrade` en el siguiente deploy deja el cluster sin el nuevo servicio.
- **Si modificaste un chart existente** (por ejemplo, agregaste `*_HOST` en `api-gateway`): revertir el commit + en el cluster aplicar el último release estable:
  ```bash
  helm history quetxal -n quetxal-tv-prod
  helm rollback quetxal <revision-anterior> -n quetxal-tv-prod
  ```
- **Si el release falla por un secret faltante**: el flag `--atomic` en `cd-release.yml` ya hace rollback automático del Helm release. Verificar el log del job `deploy-gke` y reaplicar con el secret creado.

---

## Patrones de ejemplo ya implementados (referencia)

- **Backend con DB + JWT secret** (auth): `deployment/kubernetes/charts/auth-service/`.
- **Backend con DB + SMTP** (notification): `deployment/kubernetes/charts/notification-service/` + entry en `postgresql/values.yaml` + `charts/postgresql/ddl/notification-service/init.sql`.
- **Backend con Redis compartido** (fx): `deployment/kubernetes/charts/fx-service/`.
- **Backend con DATABASE_URL compuesto** (history): `deployment/kubernetes/charts/history-service/` — el deployment incluye un `DATABASE_URL` derivado de `$(DB_PASSWORD)`.
- **Frontend nginx** (client): `deployment/kubernetes/charts/client/`.
- **Gateway con storage** (api-gateway): `deployment/kubernetes/charts/api-gateway/`.
