# Almacenamiento de media (poster / fondo / video)

El admin **sube** poster, imagen de fondo y video de las películas. El API Gateway recibe el
archivo (multipart), lo sube a un bucket **S3-compatible** y guarda la **URL pública** en la BD
(`contenido.url_poster`, `url_backdrop`, `url_video`). El reproductor (`WatchPage`) usa esa URL.

El mismo código sirve para **MinIO** (local) y **GCS** (producción): solo cambian las variables de
entorno del gateway. No hay ramas por proveedor.

> **Para el deploy de release:** los 6 secrets `STORAGE_*` deben existir en GitHub Actions
> (Settings → Secrets and variables → Actions). Ver [docs/SECRETS.md](./SECRETS.md) para los
> comandos `gcloud` exactos.

## Variables de entorno (api-gateway)

| Variable                   | MinIO local                                            | GCS producción                                 |
| -------------------------- | ------------------------------------------------------ | ---------------------------------------------- |
| `STORAGE_ENDPOINT`         | `http://minio:9000` (Docker) / `http://localhost:9000` | `https://storage.googleapis.com`               |
| `STORAGE_REGION`           | `us-east-1`                                            | `auto`                                         |
| `STORAGE_ACCESS_KEY`       | `minioadmin`                                           | `<HMAC_ACCESS_KEY>`                            |
| `STORAGE_SECRET_KEY`       | `minioadmin`                                           | `<HMAC_SECRET>`                                |
| `STORAGE_BUCKET`           | `quetxal-media`                                        | `quetxal-db-backups`                           |
| `STORAGE_PUBLIC_BASE_URL`  | `http://localhost:9000/quetxal-media`                  | `https://storage.googleapis.com/quetxal-db-backups` |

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

## Endpoint de subida

`POST /api/admin/upload` (requiere rol ADMIN). `multipart/form-data` con:
- `file`: el archivo.
- `kind`: `poster` | `backdrop` | `video`.

Respuesta: `{ "success": true, "url": "<url pública>" }`.
