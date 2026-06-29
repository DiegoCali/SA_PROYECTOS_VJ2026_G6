# Smoke tests

Suite de tests de humo que valida que los endpoints públicos del
sistema responden correctamente. Se ejecuta con **pytest** y **requests**,
sin necesidad de levantar un navegador ni de generar carga.

## Ubicación

- **Código**: `tests/smoke/`
- **Casos**: `tests/smoke/test_smoke.py` (10 tests)
- **Dependencias**: `tests/smoke/requirements.txt`
- **Reports**:
  - `reports/smoke/smoke-report.html` — reporte HTML detallado
  - `reports/smoke/junit.xml` — reporte en formato JUnit (CI-friendly)

## ¿Qué cubre?

| Test | Endpoint | Valida |
|------|----------|--------|
| `test_gateway_health` | `GET /api/health` | Servicio vivo |
| `test_gateway_info_response_shape` | `GET /api/health` | Estructura de respuesta |
| `test_auth_login_with_invalid_credentials` | `POST /api/auth/login` | Rechaza credenciales inválidas (401) |
| `test_auth_register_login_flow` | `POST /api/auth/register` + `POST /api/auth/login` | Flujo completo de registro y login |
| `test_subscription_plans_listing` | `GET /api/plans` | Lista de planes disponible |
| `test_subscription_status_requires_auth` | `GET /api/subscriptions/status` | Requiere autenticación (401) |
| `test_catalog_search_genres_requires_auth` | `GET /api/search/genres` | Requiere autenticación (401) |
| `test_fx_routes` | `GET /api/fx-service/exchange-rate/USD/GTQ` + `/api/fx-service/convert` | FX funcional |
| `test_gateway_health_repeat` | `GET /api/health` | Health check se mantiene estable |
| `test_static_client` | `GET /` | Cliente estático se sirve correctamente |

## Cómo correrlo

```bash
# 1. Activar venv (la primera vez se crea con las deps de requirements.txt)
source tests/smoke/.venv/bin/activate

# 2. Correr contra localhost (default)
make smoke

# 3. O contra un target específico
SMOKE_BASE_URL=https://quetxal.35.202.160.234.nip.io \
SMOKE_CLIENT_URL=https://quetxal.35.202.160.234.nip.io \
  python -m pytest -m smoke \
    --html=reports/smoke/smoke-report.html --self-contained-html \
    --junitxml=reports/smoke/junit.xml \
    -v tests/smoke/
```

Variables de entorno:
- `SMOKE_BASE_URL` — URL del api-gateway (default `http://localhost:3000`)
- `SMOKE_CLIENT_URL` — URL del cliente (default `http://localhost:80`)

## Resultado esperado

```
============================= 10 passed in 11.01s ==============================
```

Si algún test falla, revisar:
1. Que la URL de `SMOKE_BASE_URL` sea alcanzable.
2. Que el api-gateway no esté en medio de un rolling update.
3. Que el chart tenga las env vars correctas (especialmente `AUTH_SERVICE_HOST/PORT`, `CATALOG_SERVICE_HOST/PORT`, etc.).
4. Logs del api-gateway: `kubectl logs -n quetxal-tv-prod -l app=api-gateway --tail=200`.

## Screenshots

> Las siguientes capturas se deben tomar corriendo el comando en un
> browser o terminal y agregando el screenshot al directorio
> `tests/smoke/docs/screenshots/`.

### Screenshot 1: Run completo exitoso

```
[ INSERTAR SCREENSHOT: terminal mostrando "10 passed" y la tabla de pytest ]
```

- **Path del archivo**: `tests/smoke/docs/screenshots/smoke-pass.png`
- **Cómo tomarlo**: correr el comando de smoke y capturar la salida completa.

### Screenshot 2: Reporte HTML

```
[ INSERTAR SCREENSHOT: navegador mostrando reports/smoke/smoke-report.html ]
```

- **Path del archivo**: `tests/smoke/docs/screenshots/smoke-html-report.png`
- **Cómo tomarlo**: abrir `reports/smoke/smoke-report.html` en un navegador y capturar la vista de resumen.

### Screenshot 3: JUnit XML en CI

```
[ INSERTAR SCREENSHOT: pipeline mostrando el reporte JUnit XML cargado como artifact ]
```

- **Path del archivo**: `tests/smoke/docs/screenshots/smoke-ci-junit.png`
- **Cómo tomarlo**: en GitHub Actions, abrir el job "Run smoke tests" y capturar el artifact `smoke-report-local`.

## CI

Los smoke tests se ejecutan automáticamente en el workflow
[`.github/workflows/ci.yml`](../.github/workflows/ci.yml) (job
`deploy-local` → step "Run smoke tests"). El artifact `smoke-report-local`
contiene ambos reportes y se sube automáticamente.
