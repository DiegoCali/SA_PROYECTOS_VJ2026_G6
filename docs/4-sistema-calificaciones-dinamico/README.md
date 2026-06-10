# Documentación de Caso de Uso Extendido

Esta carpeta corresponde al caso de uso extendido **CDU04 - Sistema de Calificaciones Dinámico**.

## Estructura de la carpeta

En esta carpeta se incluyen los diagramas del módulo. Cada diagrama conserva su archivo editable crudo (`.drawio`) y su versión exportada en vector (`.svg`):

- **Diagramas de Casos de Uso**
- **Diagramas de Actividades**
- **Diagramas de Secuencias**
- **Diagramas de Entidad-Relación** (por cada microservicio involucrado)

## Diagramas del módulo

### Diagramas disponibles

- **Casos de Uso**
  - Archivo editable: [CDU04_Sistema_calificaciones_dinamico.drawio](./CDU04_Sistema_calificaciones_dinamico.drawio)
  - Archivo exportado: [CDU04_Sistema_calificaciones_dinamico.svg](./CDU04_Sistema_calificaciones_dinamico.svg)
- **Diagrama de Actividades**
  - Archivo editable: [actividades.drawio](./actividades.drawio)
  - Archivo exportado: [actividades.svg](./actividades.svg)
- **Diagrama de Secuencias**
  - Archivo editable: [secuencias.drawio](./secuencias.drawio)
  - Archivo exportado: [secuencias.svg](./secuencias.svg)
- **Diagrama Entidad-Relación**
  - Archivo editable: [entidad-relacion.drawio](./entidad-relacion.drawio)
  - Archivo exportado: [entidad-relacion.svg](./entidad-relacion.svg)

## CDU04 - Sistema de Calificaciones Dinámico

### Diagrama de Casos de Uso

![Casos de Uso CDU04](./CDU04_Sistema_calificaciones_dinamico.svg)

### Diagrama de Actividades

![Diagrama de Actividades](./actividades.svg)

### Diagrama de Secuencias

![Diagrama de Secuencias](./secuencias.svg)

### Diagrama Entidad-Relación

![Diagrama Entidad-Relación](./entidad-relacion.svg)


## Tabla CDU04 - Sistema de Calificaciones Dinámico

| Campo | Detalle |
| ----- | ------- |
| **Nombre** | Sistema de Calificaciones Dinámico |
| **Codigo** | CDU04 |
| **Actores** | Usuario |
| **Descripcion** | El sistema permite a los usuarios calificar contenido multimedia mediante un sistema de estrellas (1-5), recomendación (pulgar arriba/abajo) o una combinación de ambos. Además, calcula dinámicamente el porcentaje global de recomendación y el promedio de estrellas para cada contenido, mostrando estos resúmenes en el catálogo. |
| **Precondiciones** | El usuario tiene una sesión activa con un perfil seleccionado. El contenido existe en el catálogo. |
| **PostCondiciones** | La calificación queda registrada y asociada al perfil del usuario. Los resúmenes globales se actualizan dinámicamente. |
| **Flujo principal** | 1. El usuario selecciona un contenido del catálogo.<br>2. El usuario ingresa una calificación (estrellas, recomendación o ambos).<br>3. Se ejecuta **CDU04.1 Calificar contenido**.<br>4. El sistema almacena la calificación asociada al perfil y contenido.<br>5. El sistema actualiza los resúmenes globales del contenido.<br>6. El usuario puede consultar su calificación (**CDU04.2**) o el resumen global (**CDU04.3**). |
| **Flujo alterno** | **A1 - Calificación ya existe**: El sistema actualiza la calificación existente (upsert) en lugar de crear una nueva.<br>**A2 - Sin estrellas ni recomendación**: El sistema rechaza la calificación porque se requiere al menos uno de los dos valores.<br>**A3 - Estrellas fuera de rango**: El sistema rechaza la calificación si las estrellas no están entre 1 y 5. |
| **Reglas de negocio** | RN01: Solo se permite una calificación por (perfil, contenido).<br>RN02: Las estrellas deben estar entre 1 y 5 (inclusive).<br>RN03: Se requiere al menos estrellas o recomendado (no ambos nulos).<br>RN04: El tipo de calificación (ESTRELLAS, RECOMENDACION, MIXTA) se determina automáticamente según los valores presentes.<br>RN05: Los resúmenes globales (promedio de estrellas y porcentaje de recomendación) se calculan dinámicamente desde todas las calificaciones del contenido. |
| **Reglas de calidad** | RC01: Las calificaciones deben responder en menos de 2 segundos bajo carga normal.<br>RC02: Los cálculos de resumen deben ser eficientes mediante vistas materializadas o funciones SQL optimizadas.<br>RC03: El rating-service es agnóstico a autenticación; confía en el `profile_id` recibido desde el API Gateway. |

---

## Tabla CDU04.1 - Calificar contenido

| Campo | Detalle |
| ----- | ------- |
| **Nombre** | Calificar contenido |
| **Codigo** | CDU04.1 |
| **Actores** | Usuario |
| **Descripcion** | El usuario ingresa una calificación para un contenido específico. Puede ser solo estrellas (1-5), solo recomendación (pulgar arriba/abajo) o una combinación de ambos (calificación mixta). Si ya existe una calificación previa para ese (perfil, contenido), se actualiza automáticamente (upsert). |
| **Precondiciones** | El usuario tiene una sesión activa con perfil seleccionado. El `content_id` es válido (existe en el catálogo). |
| **PostCondiciones** | La calificación queda registrada en la tabla `calificaciones` con el tipo determinado automáticamente. Los resúmenes globales del contenido se actualizan. |
| **Flujo principal** | 1. El usuario selecciona un contenido y ingresa su calificación (estrellas, recomendado o ambos).<br>2. El cliente envía la solicitud `UpsertRating` al API Gateway con `profile_id`, `content_id`, `stars` (opcional) y `recommended` (opcional).<br>3. El API Gateway propaga la solicitud gRPC al rating-service.<br>4. El rating-service valida que al menos uno de los valores (estrellas o recomendado) esté presente.<br>5. El rating-service valida que las estrellas estén entre 1 y 5 (si están presentes).<br>6. El rating-service ejecuta `upsert_calificacion()` que realiza INSERT ... ON CONFLICT DO UPDATE.<br>7. El trigger `trg_calificaciones_set_metadata` auto-determina `tipo_calificacion` y actualiza timestamps.<br>8. El rating-service retorna `RatingResponse` con la calificación creada/actualizada. |
| **Flujo alterno** | **A1 - Calificación ya existe**: En lugar de INSERT, se ejecuta UPDATE sobre la fila existente, preservando el `id` original.<br>**A2 - Solo estrellas**: El tipo se determina como `ESTRELLAS`, `recomendado` queda NULL.<br>**A3 - Solo recomendado**: El tipo se determina como `RECOMENDACION`, `estrellas` queda NULL.<br>**A4 - Ambos presentes**: El tipo se determina como `MIXTA`.<br>**FE1 - profile_id inválido**: El sistema rechaza la solicitud con error "profile_id debe ser un UUID valido".<br>**FE2 - content_id vacío**: El sistema rechaza con "content_id es requerido".<br>**FE3 - Sin estrellas ni recomendado**: El sistema rechaza con "Se requiere al menos estrellas o recomendado".<br>**FE4 - Estrellas fuera de rango**: El sistema rechaza con "stars debe estar entre 1 y 5". |
| **Reglas de negocio** | RN01: Solo se permite una calificación por (perfil, contenido) — unicidad garantizada por constraint.<br>RN02: Las estrellas deben estar entre 1 y 5 (inclusive) o ser NULL.<br>RN03: Al menos uno de `estrellas` o `recomendado` debe ser no NULL.<br>RN04: El `tipo_calificacion` se determina automáticamente: `ESTRELLAS` (solo estrellas), `RECOMENDACION` (solo recomendado), `MIXTA` (ambos). |
| **Reglas de calidad** | RC01: La operación upsert debe completarse en menos de 500 ms.<br>RC02: El trigger de metadata no debe agregar latencia significativa. |

---

## Tabla CDU04.2 - Consultar mi calificación

| Campo | Detalle |
| ----- | ------- |
| **Nombre** | Consultar mi calificación |
| **Codigo** | CDU04.2 |
| **Actores** | Usuario |
| **Descripcion** | El usuario consulta su propia calificación para un contenido específico. El sistema retorna los valores de estrellas, recomendado, tipo de calificación y timestamps. |
| **Precondiciones** | El usuario tiene una sesión activa con perfil seleccionado. |
| **PostCondiciones** | Se retorna la calificación del perfil para el contenido solicitado, o un indicador de que no existe calificación. |
| **Flujo principal** | 1. El usuario accede a un contenido del catálogo.<br>2. El cliente envía la solicitud `GetProfileRating` al API Gateway con `profile_id` y `content_id`.<br>3. El API Gateway propaga la solicitud gRPC al rating-service.<br>4. El rating-service consulta la tabla `calificaciones` filtrando por `perfil_id` y `contenido_id`.<br>5. Si existe una calificación, retorna `RatingResponse` con los datos completos (estrellas, recomendado, tipo, timestamps).<br>6. Si no existe, retorna `RatingResponse` con `success: true` pero `rating` vacío. |
| **Flujo alterno** | **A1 - Sin calificación previa**: El sistema retorna una respuesta exitosa pero sin datos de calificación, permitiendo al cliente mostrar el formulario vacío.<br>**FE1 - content_id inválido**: El sistema retorna error controlado. |
| **Reglas de negocio** | RN01: Solo se retorna la calificación del perfil solicitante (aislamiento por perfil).<br>RN02: Los timestamps se retornan en formato Unix milliseconds (int64). |
| **Reglas de calidad** | RC01: La consulta debe responder en menos de 200 ms bajo carga normal.<br>RC02: La consulta utiliza índices en `perfil_id` y `contenido_id` para optimización. |

---

## Tabla CDU04.3 - Consultar resumen de calificaciones

| Campo | Detalle |
| ----- | ------- |
| **Nombre** | Consultar resumen de calificaciones |
| **Codigo** | CDU04.3 |
| **Actores** | Usuario, Sistema |
| **Descripcion** | El sistema calcula y retorna el resumen global de calificaciones para un contenido específico, incluyendo: promedio de estrellas, cantidad total de calificaciones, cantidad de recomendaciones (pulgar arriba/abajo), porcentaje de recomendación y conteos detallados. También soporta consultas en lote para múltiples contenidos. |
| **Precondiciones** | El `content_id` existe en el catálogo. |
| **PostCondiciones** | Se retorna un `ContentRatingSummary` con los agregados calculados dinámicamente. |
| **Flujo principal** | 1. El usuario o el sistema solicita el resumen de un contenido mediante `GetContentSummary` o `GetContentSummaries` (lote).<br>2. El rating-service consulta la vista `vw_resumen_calificaciones`.<br>3. La vista invoca las funciones `calcular_promedio_estrellas()` y `calcular_porcentaje_recomendacion()` para el `contenido_id`.<br>4. El sistema retorna `ContentSummaryResponse` o `ContentSummariesResponse` con los datos agregados. |
| **Flujo alterno** | **A1 - Sin calificaciones**: El sistema retorna un resumen con todos los conteos en 0 y promedios en 0 (no error).<br>**A2 - Solo estrellas sin recomendaciones**: El porcentaje de recomendación se calcula como fallback: `(avg_stars / 5.0) * 100`.<br>**A3 - Consulta en lote**: Se procesan múltiples `content_ids` en una sola consulta SQL y se retornan todos los resúmenes. Si algún `content_id` no tiene calificaciones, se retorna con valores en 0. |
| **Reglas de negocio** | RN01: El promedio de estrellas se calcula como `ROUND(AVG(estrellas), 2)` solo sobre filas con estrellas no NULL.<br>RN02: El porcentaje de recomendación se calcula como `(thumbs_up_count / total_recommendations) * 100`.<br>RN03: Si no hay recomendaciones pero sí estrellas, el porcentaje usa fallback: `(avg_stars / 5.0) * 100`.<br>RN04: Si no hay calificaciones, todos los valores retornan 0 (no error). |
| **Reglas de calidad** | RC01: Las consultas a la vista deben responder en menos de 300 ms.<br>RC02: La vista y funciones están optimizadas con índices en `contenido_id`.<br>RC03: Las consultas en lote deben ser eficientes mediante `WHERE contenido_id = ANY($1)`. |

---

## Tabla CDU04.4 - Eliminar calificación

| Campo | Detalle |
| ----- | ------- |
| **Nombre** | Eliminar calificación |
| **Codigo** | CDU04.4 |
| **Actores** | Usuario |
| **Descripcion** | El usuario elimina su calificación previamente registrada para un contenido específico. La eliminación es permanente y los resúmenes globales se actualizan automáticamente. |
| **Precondiciones** | El usuario tiene una sesión activa con perfil seleccionado. Existe una calificación registrada para ese (perfil, contenido). |
| **PostCondiciones** | La calificación se elimina de la tabla `calificaciones`. Los resúmenes globales del contenido se actualizan (menos calificaciones, posibles cambios en promedios). |
| **Flujo principal** | 1. El usuario selecciona eliminar su calificación de un contenido.<br>2. El cliente envía la solicitud `DeleteRating` al API Gateway con `profile_id` y `content_id`.<br>3. El API Gateway propaga la solicitud gRPC al rating-service.<br>4. El rating-service ejecuta `DELETE FROM calificaciones WHERE perfil_id = $1 AND contenido_id = $2`.<br>5. El rating-service retorna `OperationResponse` con `success: true` si se eliminó al menos una fila.<br>6. Los resúmenes globales se recalculan automáticamente en la próxima consulta. |
| **Flujo alterno** | **A1 - Sin calificación previa**: El sistema retorna `success: true` pero no elimina ninguna fila (operación idempotente).<br>**FE1 - profile_id inválido**: El sistema retorna error controlado.<br>**FE2 - Error de base de datos**: El sistema retorna `success: false` con mensaje de error. |
| **Reglas de negocio** | RN01: Solo se puede eliminar la propia calificación (aislamiento por perfil).<br>RN02: La eliminación es permanente; no hay recuperación de calificaciones eliminadas.<br>RN03: Los resúmenes globales se actualizan automáticamente porque se calculan dinámicamente desde la tabla. |
| **Reglas de calidad** | RC01: La eliminación debe completarse en menos de 200 ms.<br>RC02: La operación es idempotente; eliminar una calificación inexistente no genera error. |

---

## Detalles de Implementación

### Tipos de Calificación

El sistema determina automáticamente el tipo de calificación mediante el trigger `trg_calificaciones_set_metadata`:

| Tipo | Condición | Significado |
|------|-----------|-------------|
| `ESTRELLAS` | Solo `estrellas` está presente | Calificación pura por estrellas (1-5) |
| `RECOMENDACION` | Solo `recomendado` está presente | Calificación pura por recomendación (pulgar arriba/abajo) |
| `MIXTA` | Ambos `estrellas` y `recomendado` están presentes | Combinación de estrellas y recomendación |

### Funciones de Base de Datos

| Función | Propósito |
|---------|-----------|
| `calcular_promedio_estrellas(p_contenido_id)` | Retorna el promedio de estrellas para un contenido (0 si no hay calificaciones). |
| `calcular_porcentaje_recomendacion(p_contenido_id)` | Retorna el porcentaje de recomendación. Usa fallback basado en estrellas si no hay recomendaciones. |
| `upsert_calificacion(...)` | INSERT ... ON CONFLICT DO UPDATE para crear o actualizar calificaciones. |
| `resolver_tipo_calificacion(p_estrellas, p_recomendado)` | Determina el tipo de calificación según los valores presentes. |

### Vistas de Base de Datos

| Vista | Propósito |
|-------|-----------|
| `vw_resumen_calificaciones` | Agrega por `contenido_id`: total de calificaciones, conteos de estrellas, conteos de recomendaciones (pulgar arriba/abajo), promedio de estrellas y porcentaje de recomendación. |

### Comunicación entre Servicios

El rating-service es un **servidor gRPC puro** que no llama a otros servicios. Toda la orquestación se realiza a través del API Gateway:

```
Client (React) --HTTP/REST--> API Gateway (NestJS) --gRPC--> rating-service:50055
                                    |
                                    v
                          rating-service --SQL--> PostgreSQL (rating_service_db)
```

**Endpoints REST expuestos por el API Gateway:**

| Método HTTP | Ruta | Requiere Auth | Mapea a RPC |
|-------------|------|---------------|-------------|
| `POST` | `/ratings/:contentId` | Sí (JWT/cookie) | `UpsertRating` |
| `GET` | `/ratings/:contentId/me` | Sí (JWT/cookie) | `GetProfileRating` |
| `GET` | `/ratings/:contentId/summary` | No | `GetContentSummary` |
| `GET` | `/ratings/:contentId/average` | No | `GetContentSummary` (extrae promedio + %) |
| `GET` | `/ratings/:contentId/count` | No | `GetContentSummary` (extrae conteos) |
| `DELETE` | `/ratings/:contentId` | Sí (JWT/cookie) | `DeleteRating` |

El API Gateway extrae el `activeProfileId` del token JWT (header `Authorization: Bearer` o cookie `qtv_session`) y lo pasa como `profile_id` al rating-service. El rating-service es **agnóstico a autenticación** — confía en el `profile_id` recibido.
