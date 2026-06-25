# Pruebas de Carga — Locust (Quetxal TV)

## Archivos

```
scripts/locust/
├── .env                    ← credenciales reales (gitignored)
├── .env.example            ← template documentado
├── Dockerfile              ← imagen Docker para Locust
├── docker-compose.yml      ← orquestador standalone (nube)
├── locustfile.py           ← 3 perfiles de usuario simulado
├── run_test.sh             ← runner local (sin Docker)
└── README.md
```

## Perfiles de usuario simulados

| Clase | Peso | Descripción |
|---|---|---|
| `AnonymousUser` | 40% | Catálogo público, búsqueda, planes, FX |
| `AuthenticatedUser` | 50% | Login, sesión, perfiles, calificaciones, historial, recomendaciones |
| `AdminUser` | 10% | Panel admin: CRUD contenido, auditoría, publicación |

---

## Local — Locust se construye y queda listo

El servicio `locust` está en `docker-compose.local.yml`. Con `up -d --build` se construye la imagen y el contenedor queda vivo, pero la prueba no arranca sola. El disparador oficial es `run_test.sh`.

```bash
# 1. Levantar toda la plataforma incluyendo Locust
docker compose -f docker-compose.local.yml up -d --build

# 2. Cuando quieras correr la prueba:
docker compose -f docker-compose.local.yml exec locust /app/run_test.sh

# 3. El reporte queda en reports/locust/
```

---

## Nube — GCP

### 1. Construir y subir imagen al Artifact Registry

```bash
export GCP_REGION=us-central1
export GCP_PROJECT=tu-proyecto
export IMAGE_TAG="${GCP_REGION}-docker.pkg.dev/${GCP_PROJECT}/quetxal/locust:latest"

docker build -f scripts/locust/Dockerfile -t "${IMAGE_TAG}" .
docker push "${IMAGE_TAG}"
```

### 2. Ejecutar en Compute Engine

```bash
API_BASE_URL=https://quetxal.<IP>.nip.io \
  docker compose -f scripts/locust/docker-compose.yml up -d locust

docker compose -f scripts/locust/docker-compose.yml exec locust /app/run_test.sh

# Descargar reporte:
# reports/locust/load_test_<timestamp>.html
```

### 3. O directo con docker run

```bash
docker run --rm \
  -e API_BASE_URL=https://quetxal.<IP>.nip.io \
  -e USERS=500 \
  -e SPAWN_RATE=20 \
  -e RUN_TIME=10m \
  -e TEST_ADMIN_EMAIL=admin@gmail.com \
  -e TEST_ADMIN_PASSWORD=admin123 \
  -v "$(pwd)/reports/locust:/reports" \
  quetxal-locust:latest \
  /app/run_test.sh
```

### 4. Como Kubernetes Job (GKE)

```yaml
# deployment/kubernetes/templates/locust-job.yaml
apiVersion: batch/v1
kind: Job
metadata:
  name: locust-load-test
spec:
  template:
    spec:
      containers:
        - name: locust
          image: <REGISTRY>/quetxal/locust:latest
          args:
            - "--host=https://quetxal.<IP>.nip.io"
            - "--headless"
            - "--users=500"
            - "--spawn-rate=20"
            - "--run-time=10m"
            - "--html=/reports/load_test_result.html"
            - "--csv=/reports/load_test_result"
          env:
            - name: TEST_ADMIN_EMAIL
              valueFrom:
                secretKeyRef:
                  name: locust-creds
                  key: admin-email
            - name: TEST_ADMIN_PASSWORD
              valueFrom:
                secretKeyRef:
                  name: locust-creds
                  key: admin-password
          volumeMounts:
            - name: reports
              mountPath: /reports
      volumes:
        - name: reports
          emptyDir: {}
      restartPolicy: Never
```

---

## Opción B — Sin Docker (solo local)

```bash
pip install locust

# Variables desde .env (se lee automático)
./scripts/locust/run_test.sh

# O sobreescribir en línea
API_BASE_URL=http://localhost:3000 USERS=100 RUN_TIME=5m ./scripts/locust/run_test.sh
```

---

## Variables de entorno

| Variable | Default | Descripción |
|---|---|---|
| `API_BASE_URL` | `http://localhost:3000` | URL base del API Gateway |
| `USERS` | `50` | Usuarios concurrentes pico |
| `SPAWN_RATE` | `5` | Usuarios creados por segundo |
| `RUN_TIME` | `2m` | Duración (`30s`, `5m`, `10m`) |
| `TEST_USER_EMAIL` | `loadtest@quetxal.tv` | Login usuarios de prueba |
| `TEST_USER_PASSWORD` | `LoadTest123!` | Password usuarios de prueba |
| `TEST_ADMIN_EMAIL` | `admin@gmail.com` | Email admin real de la BD |
| `TEST_ADMIN_PASSWORD` | `admin123` | Password admin real de la BD |
| `OUTPUT_DIR` | `reports/locust` | Directorio de salida |

---

## Flujo de trabajo

1. **Construir y levantar** → `docker compose -f docker-compose.local.yml up -d --build`
2. **Ejecutar prueba** → `docker compose -f docker-compose.local.yml exec locust /app/run_test.sh`
3. **Revisar evidencia** → abrir `reports/locust/load_test_<timestamp>.html`
4. **Ajustar** → editar `scripts/locust/.env` con más usuarios/duración
5. **Nube** → construir imagen, subir y luego ejecutar `/app/run_test.sh`
6. **Entrega** → incluir el HTML generado como evidencia
