# Almacenamiento de media (poster / fondo / video)

El admin **sube** poster, imagen de fondo y video de las películas. El API Gateway recibe el
archivo (multipart), lo sube a un bucket **S3-compatible** y guarda la **URL pública** en la BD
(`contenido.url_poster`, `url_backdrop`, `url_video`). El reproductor (`WatchPage`) usa esa URL.

El mismo código sirve para **MinIO** (local) y **GCS** (producción): solo cambian las variables de
entorno del gateway. No hay ramas por proveedor.

## Variables de entorno (api-gateway)

| Variable                   | MinIO local                                            | GCS producción                                 |
| -------------------------- | ------------------------------------------------------ | ---------------------------------------------- |
| `STORAGE_ENDPOINT`         | `http://minio:9000` (Docker) / `http://localhost:9000` | `https://storage.googleapis.com`               |
| `STORAGE_REGION`           | `us-east-1`                                            | `auto`                                         |
| `STORAGE_ACCESS_KEY`       | `minioadmin`                                           | `<HMAC_ACCESS_KEY>`                            |
| `STORAGE_SECRET_KEY`       | `minioadmin`                                           | `<HMAC_SECRET>`                                |
| `STORAGE_BUCKET`           | `quetxal-media`                                        | `quetxal-media`                                |
| `STORAGE_PUBLIC_BASE_URL`  | `http://localhost:9000/quetxal-media`                  | `https://storage.googleapis.com/quetxal-media` |
| `STORAGE_FORCE_PATH_STYLE` | `true`                                                 | `true`                                         |
| `STORAGE_MAX_UPLOAD_BYTES` | `629145600` (600 MB)                                   | igual                                          |

> **Nota:** `STORAGE_ENDPOINT` lo usa el SDK del servidor (red interna). `STORAGE_PUBLIC_BASE_URL`
> es lo que se guarda en la BD y consume el navegador. Por eso en Docker son distintos
> (`minio:9000` vs `localhost:9000`).

## Local con MinIO (Docker)

Ya está todo en `docker-compose.local.yml`:

```bash
docker-compose -f docker-compose.local.yml up -d --build
```

- Consola web: <http://localhost:9001> (usuario `minioadmin`, clave `minioadmin`).
- El servicio `minio-setup` crea el bucket `quetxal-media` y lo deja con **lectura pública**.
- Las URLs quedan como `http://localhost:9000/quetxal-media/videos/<uuid>.mp4`.

## Producción con GCS — paso a paso

```bash
# 1. Autenticación y proyecto
gcloud auth login
gcloud config set project <TU_PROJECT_ID>

# 2. Crear el bucket
gcloud storage buckets create gs://quetxal-media \
  --location=us-central1 --uniform-bucket-level-access

# 3. Hacerlo público para lectura
gcloud storage buckets add-iam-policy-binding gs://quetxal-media \
  --member=allUsers --role=roles/storage.objectViewer

# 4. Habilitar interoperabilidad S3 + crear llave HMAC (sobre una service account)
gcloud storage hmac keys create <SERVICE_ACCOUNT_EMAIL>
#  -> guarda el Access Key y el Secret que imprime
```

Luego setea en el `.env` de producción del gateway las variables de la columna "GCS" de arriba.
El código no cambia: MinIO y GCS se hablan por la misma API S3.

## Endpoint de subida

`POST /api/admin/upload` (requiere rol ADMIN). `multipart/form-data` con:
- `file`: el archivo.
- `kind`: `poster` | `backdrop` | `video`.

Respuesta: `{ "success": true, "url": "<url pública>" }`.
