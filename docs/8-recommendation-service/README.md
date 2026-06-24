# Documentacion de Caso de Uso Extendido

Esta carpeta corresponde al caso de uso extendido **CDU08 - Motor Inteligente de Recomendacion**.

## Estructura de la carpeta

En esta carpeta se incluyen los diagramas del modulo. Cada diagrama conserva su archivo editable crudo (`.drawio`) y su version exportada en vector (`.svg`):

- **Documentacion complementaria**
  - Explicacion del algoritmo: [algoritmo-recomendacion.md](./algoritmo-recomendacion.md)
  - Aplicacion de SOLID: [SOLID.md](./SOLID.md)

- **Diagrama de Casos de Uso**
  - Archivo editable: [CDU-recommendation-service.drawio](./CDU-recommendation-service.drawio)
  - Archivo exportado: [CDU-recommendation-service.svg](./CDU-recommendation-service.svg)
- **Diagrama de Actividades**
  - Archivo editable: [act-recommendation-service.drawio](./act-recommendation-service.drawio)
  - Archivo exportado: [act-recommendation-service.svg](./act-recommendation-service.svg)
- **Diagrama de Secuencias**
  - Archivo editable: [secuencia-recommendation-service.drawio](./secuencia-recommendation-service.drawio)
  - Archivo exportado: [secuencia-recommendation-service.svg](./secuencia-recommendation-service.svg)
- **Diagrama Entidad-Relacion**
  - Archivo editable: [ER_recommendation-service.drawio](./ER_recommendation-service.drawio)
  - Archivo exportado: [ER_recommendation-service.svg](./ER_recommendation-service.svg)

---

## CDU08 - Motor Inteligente de Recomendacion

### Diagrama de Casos de Uso
![Casos de Uso CDU08](./CDU-recommendation-service.svg)

### Diagrama de Actividades
![Diagrama de Actividades](./act-recommendation-service.svg)

### Diagrama de Secuencias
![Diagrama de Secuencias](./secuencia-recommendation-service.svg)

### Diagrama Entidad-Relacion
![Diagrama Entidad-Relacion](./ER_recommendation-service.svg)

---

## Tabla CDU08 - Obtener Recomendaciones Personalizadas

| Campo | Detalle |
| ----- | ------- |
| **Nombre** | Obtener Recomendaciones Personalizadas |
| **Codigo** | CDU08 |
| **Actores** | Usuario (Perfil activo), Sistema |
| **Descripcion** | El sistema analiza el historial de reproduccion reciente y las calificaciones previas del perfil activo para generar una seccion personalizada titulada "Recomendados para ti" en la pagina principal del catalogo. |
| **Precondiciones** | - El usuario ha iniciado sesion y tiene un perfil activo seleccionado.<br>- El perfil tiene al menos una interaccion registrada (historial de reproduccion o calificacion) para obtener recomendaciones personalizadas. Si no hay datos, el sistema entrega un fallback con contenido popular. |
| **PostCondiciones** | - Se despliega la seccion "Recomendados para ti" en el catalogo principal con contenido ordenado por puntaje de afinidad.<br>- Cada recomendacion incluye: porcentaje de afinidad, motivo de la recomendacion, y generos coincidentes. |
| **Flujo principal** | 1. El usuario accede a la pagina de catalogo (`/catalogo`).<br>2. El frontend solicita al API Gateway `GET /api/recommendations?limit=10`.<br>3. El API Gateway extrae el `profileId` activo del token JWT y llama via gRPC al `recommendation-service`.<br>4. El `recommendation-service` consulta el historial del perfil al `history-service` via gRPC.<br>5. El `recommendation-service` consulta las calificaciones del perfil al `rating-service` via gRPC.<br>6. Para cada contenido con senal positiva (visto o calificado alto), el `recommendation-service` consulta los generos al `catalog-service` via gRPC.<br>7. El motor construye un vector de preferencia de generos ponderado por progreso de reproduccion y calificaciones.<br>8. Busca candidatos en el catalogo con generos similares, excluyendo contenidos ya vistos/calificados.<br>9. Calcula similitud de coseno entre el vector del usuario y cada candidato.<br>10. Retorna el top K ordenado por score descendente, con motivo y generos coincidentes.<br>11. El API Gateway reenvia la respuesta al frontend.<br>12. El frontend resuelve los `contentId` a objetos `Movie` via `catalog-service` y renderiza la seccion "Recomendados para ti". |
| **Flujo alterno** | **A1 - Sin datos de usuario**: Si el perfil no tiene historial ni calificaciones, el motor retorna contenido popular de generos genericos (Accion, Drama, Comedia, Ciencia Ficcion) como fallback.<br>**A2 - Servicio no disponible**: Si el `recommendation-service` no responde, el API Gateway retorna error 500 y el frontend oculta la seccion de recomendados silenciosamente.<br>**A3 - Catalogo sin coincidencias**: Si el vector de generos del usuario no encuentra candidatos en el catalogo, se retorna fallback con contenido popular. |
| **Reglas de negocio** | RN01: El algoritmo utilizado es **Content-Based Filtering** basado en generos, uno de los enfoques iconicos de Netflix listados en la especificacion del proyecto.<br>RN02: Las senales del usuario se ponderan: historial de reproduccion (peso 1.0, escalado por progreso) y calificaciones (peso 2.0, con senal positiva/negativa).<br>RN03: Calificaciones positivas (4-5 estrellas, recomendado=true) aumentan el peso de los generos asociados.<br>RN04: Calificaciones negativas (1-2 estrellas, recomendado=false) penalizan los generos asociados, reduciendo su peso en el vector de preferencia.<br>RN05: Las calificaciones son independientes del historial: un contenido calificado positivamente influye aunque no este en el historial de reproduccion.<br>RN06: Los contenidos ya vistos o calificados se excluyen de las recomendaciones.<br>RN07: Se devuelve un maximo configurable de recomendaciones (por defecto 10, maximo 50). |
| **Reglas de calidad** | RC01: La generacion de recomendaciones debe completarse en menos de 3 segundos para no afectar la experiencia de usuario.<br>RC02: Las recomendaciones deben ser deterministas para el mismo perfil y conjunto de datos (misma entrada produce misma salida).<br>RC03: El servicio debe mantener una separacion clara entre logica de recomendacion, transporte gRPC y acceso a servicios externos para facilitar pruebas y mantenimiento.<br>RC04: La comunicacion entre servicios es exclusivamente via gRPC con Protocol Buffers, siguiendo el estandar del proyecto. |

---

## Tabla CDU08.1 - Generar Recomendaciones (Backend)

| Campo | Detalle |
| ----- | ------- |
| **Nombre** | Generar Recomendaciones (Motor Backend) |
| **Codigo** | CDU08.1 |
| **Actores** | recommendation-service (microservicio) |
| **Descripcion** | El microservicio `recommendation-service` implementa el algoritmo Content-Based Filtering. Construye un perfil de preferencias del usuario a partir de su historial de reproduccion y calificaciones, y genera una lista rankeada de contenidos recomendados. |
| **Precondiciones** | - Los servicios `history-service`, `rating-service` y `catalog-service` estan disponibles via gRPC.<br>- El `profile_id` recibido es un UUID valido. |
| **PostCondiciones** | - Se retorna una lista de `RecommendationItem` con `content_id`, `score`, `reason`, `matching_genres`.<br>- Los resultados se almacenan en cache en la tabla `recomendaciones_cache`. |
| **Flujo principal** | 1. `RecommendationGrpcService.GetRecommendations()` recibe `profile_id` y `limit`.<br>2. `GrpcHistoryRepository` consulta `history-service.ListRecentHistory(profile_id, limit=30)`.<br>3. `GrpcRatingRepository` consulta `rating-service.ListProfileRatings(profile_id)`.<br>4. `UserProfileBuilder.build_genre_vector()` itera el historial y calificaciones, consultando `catalog-service.GetContentDetail()` para obtener generos de cada contenido.<br>5. Pondera generos por senal: historial usa `(1.0 * (1 + progreso_ratio))`, calificaciones usan `_rating_signal()` que combina estrellas (escala -1 a +1) y recomendado (+0.75 / -0.75).<br>6. `ContentBasedStrategy.recommend()` obtiene los top 5 generos del vector y busca candidatos via `catalog-service.SearchContent(genero)`.<br>7. `ContentAnalyzer.cosine_similarity()` calcula la similitud entre el vector del usuario y cada candidato.<br>8. Se rankea por score descendente y se retornan los top K con motivos y generos coincidentes. |
| **Flujo alterno** | **A1 - Vector vacio**: Si el perfil no tiene senales (sin historial ni calificaciones), `user_genre_vector` es un Counter vacio. Se ejecuta `_fallback_recommendations()` con generos populares.<br>**A2 - Error en servicio externo**: Si alguna llamada gRPC a `history-service`, `rating-service` o `catalog-service` falla, se captura la excepcion y se retorna `success=false` con mensaje de error. |
| **Reglas de negocio** | RN01: La senal de calificacion `_rating_signal()` combina estrellas y recomendado: `(estrellas - 3) / 2` para la componente de estrellas, y `+0.75` o `-0.75` para la componente de recomendado. Una calificacion de 5 estrellas con recomendado=true genera senal +1.75. Una de 1 estrella con recomendado=false genera senal -1.75.<br>RN02: El mapeo de generos normalizados a nombres del catalogo usa `_to_catalog_genre_name()`: "accion" -> "Accion", "ciencia ficcion" -> "Ciencia Ficcion", etc.<br>RN03: Los motivos de recomendacion se rotan entre 3 frases: "Basado en tu interes en generos similares", "Porque te gusto contenido parecido", "Recomendado por tus preferencias". |
| **Reglas de calidad** | RC01: La similitud de coseno se calcula sin dependencias externas (numpy) para mantener el servicio ligero.<br>RC02: Los protos gRPC se compilan en caliente al iniciar el contenedor via `grpc_tools.protoc`, sin requerir compilacion previa. |

---

## Tabla CDU08.2 - Visualizar Recomendaciones (Frontend)

| Campo | Detalle |
| ----- | ------- |
| **Nombre** | Visualizar Seccion de Recomendaciones |
| **Codigo** | CDU08.2 |
| **Actores** | Usuario, Frontend (React) |
| **Descripcion** | El frontend consume el endpoint `GET /api/recommendations`, resuelve los `contentId` a objetos `Movie` del catalogo, y renderiza la seccion "Recomendados para ti" con cards que incluyen el porcentaje de afinidad, el motivo y los generos coincidentes en formato de chips. |
| **Precondiciones** | - El usuario esta autenticado y tiene un perfil activo.<br>- El API Gateway tiene el endpoint `/api/recommendations` registrado. |
| **PostCondiciones** | - Se muestra la seccion "Recomendados para ti" debajo de "Seguir Viendo" en la pagina de catalogo.<br>- Cada card muestra: poster del contenido, porcentaje de afinidad, motivo textual y chips de generos coincidentes. |
| **Flujo principal** | 1. `CatalogPage` monta el componente y ejecuta `fetchRecommendations()`.<br>2. Llama a `getRecommendations(10)` que hace `GET /api/recommendations?limit=10`.<br>3. Si la respuesta es exitosa y tiene recomendaciones, itera sobre ellas.<br>4. Para cada `RecommendationItem`, resuelve el `contentId` llamando a `getContentById()` del catalogo.<br>5. Construye un array de `RecommendedMovie` con `movie`, `score`, `reason`, `matchingGenres`.<br>6. Renderiza `RecommendedMovieRow` con el titulo "Recomendados para ti".<br>7. `RecommendedMovieRow` muestra cada card con `MovieCard` + ficha inferior con afinidad, motivo y chips de generos. |
| **Flujo alterno** | **A1 - Sin recomendaciones**: Si la respuesta es `success: true` pero `recommendations` es un array vacio, no se renderiza la seccion.<br>**A2 - Error de red**: Si la llamada al API falla (500, timeout), se captura el error y la seccion no se muestra. El error se registra en consola para depuracion. |
| **Reglas de negocio** | RN01: La afinidad se muestra como porcentaje (`Math.round(score * 100)`), con un minimo de 1%.<br>RN02: Los generos coincidentes se renderizan como chips (`badges`) con borde y fondo semitransparente.<br>RN03: Si no hay generos coincidentes, solo se muestra el motivo textual. |
| **Reglas de calidad** | RC01: La seccion de recomendados debe cargarse en paralelo con las demas secciones del catalogo (Tendencias, Estrenos, etc.) sin bloquear el renderizado inicial.<br>RC02: El componente `RecommendedMovieRow` reutiliza `MovieCard` existente para mantener consistencia visual. |

---

## Algoritmo de Recomendacion

### Content-Based Filtering basado en Generos

El motor implementa **Content-Based Filtering**, uno de los algoritmos iconicos de Netflix. La eleccion se justifica porque:

- **No requiere cold-start masivo**: funciona con los datos de un solo perfil.
- **Aprovecha los datos existentes**: generos del `catalog-service`, historial del `history-service`, calificaciones del `rating-service`.
- **Es extensible**: el diseno con `RecommendationStrategy` (Strategy Pattern) permite agregar Collaborative Filtering o enfoques hibridos sin modificar el codigo existente.

### Ecuacion de Senal

Para cada contenido con el que el perfil interactuo, se calcula una senal:

```
senal_historial = history_weight * (1.0 + progreso_segundos / duracion_total_segundos)
senal_rating    = rating_weight * ((estrellas - 3) / 2 + (recomendado ? 0.75 : -0.75))
```

Donde:
- `history_weight = 1.0`
- `rating_weight = 2.0`
- Las calificaciones son independientes del historial.

### Similitud de Coseno

La afinidad entre el vector de preferencia del usuario `U` y el vector de generos de un contenido `C` se calcula como:

```
similitud(U, C) = (U · C) / (||U|| * ||C||)
```

Donde `U` contiene los pesos acumulados por genero y `C` es un vector binario (1.0 si el contenido tiene el genero, 0.0 si no).

---

## Arquitectura de Microservicios

### Comunicacion entre Servicios

```
Frontend (React) ──REST──> API Gateway (NestJS :3000) ──gRPC──> recommendation-service (Python :50059)
                                                                      │
                                      ┌─────────────────────────────────┼─────────────────────────────────┐
                                      │                                 │                                 │
                                      ▼                                 ▼                                 ▼
                               history-service                      rating-service                   catalog-service
                               (Go :50057)                          (Python :50055)                 (Node.js :50053)
                               historial_reproduccion               calificaciones                  contenido + generos
```

Toda la comunicacion entre servicios es via **gRPC con Protocol Buffers**, siguiendo el estandar del proyecto. El `recommendation-service` actua como **orquestador**: no almacena datos de contenido, historial ni calificaciones; los agrega desde los servicios existentes.

### Contrato gRPC

Archivo: `src/protobufs/recommendation.proto`

```protobuf
service RecommendationService {
  rpc GetRecommendations(GetRecommendationsRequest) returns (GetRecommendationsResponse);
}

message GetRecommendationsRequest {
  string profile_id = 1;
  int32 limit = 2;
}

message RecommendationItem {
  string content_id = 1;
  double score = 2;
  string reason = 3;
  repeated string matching_genres = 4;
}

message GetRecommendationsResponse {
  bool success = 1;
  repeated RecommendationItem recommendations = 2;
  string error_message = 3;
}
```

### Endpoints REST (API Gateway)

| Metodo | Ruta | Descripcion |
| ------ | ---- | ----------- |
| GET | `/api/recommendations?limit={n}` | Obtiene recomendaciones personalizadas para el perfil activo. Requiere autenticacion (token JWT o cookie de sesion). `limit` es opcional (default 10, max 50). |

### Dependencias entre servicios

| Origen | Destino | Metodo gRPC | Proposito |
| ------ | ------- | ----------- | --------- |
| recommendation-service | history-service:50057 | `ListRecentHistory` | Obtener historial reciente del perfil |
| recommendation-service | rating-service:50055 | `ListProfileRatings` | Obtener todas las calificaciones del perfil |
| recommendation-service | catalog-service:50053 | `GetContentDetail` | Obtener generos de un contenido |
| recommendation-service | catalog-service:50053 | `SearchContent` | Buscar contenidos por genero |
| API Gateway | recommendation-service:50059 | `GetRecommendations` | Solicitar recomendaciones |

---


## Base de Datos

El `recommendation-service` tiene su propia base de datos PostgreSQL (`recommendation_service_db`) que almacena la cache de recomendaciones generadas.

### Tabla: recomendaciones_cache

| Columna | Tipo | Descripcion |
| ------- | ---- | ----------- |
| id | UUID PK | Identificador unico |
| perfil_id | UUID NOT NULL | Perfil para el que se genero la recomendacion |
| contenido_id | UUID NOT NULL | Contenido recomendado |
| score | DOUBLE PRECISION NOT NULL | Puntaje de afinidad (0-1) |
| reason | TEXT NOT NULL | Motivo textual de la recomendacion |
| matching_genres | TEXT[] NOT NULL | Generos que coincidieron |
| generated_at | TIMESTAMPTZ NOT NULL | Fecha de generacion |

**Restricciones**:
- UNIQUE (perfil_id, contenido_id)
- INDEX (perfil_id, generated_at DESC)

---
