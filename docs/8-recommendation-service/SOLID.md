# Aplicacion de SOLID en recommendation-service

Este documento explica como se aplican los principios **SOLID** en el microservicio `recommendation-service`.

---

## S - Single Responsibility Principle

Cada clase o archivo tiene una sola responsabilidad clara.

### Archivos que pertenecen a S

- [`src/recommendation-service/app/services/recommendation_engine.py`](../../src/recommendation-service/app/services/recommendation_engine.py)
  - Orquesta el flujo de recomendacion.
  - Decide como combinar historial, ratings y catalogo.

- [`src/recommendation-service/app/services/user_profile_builder.py`](../../src/recommendation-service/app/services/user_profile_builder.py)
  - Construye el vector de preferencias del perfil.
  - Traduce historial y calificaciones a pesos por genero.

- [`src/recommendation-service/app/services/content_analyzer.py`](../../src/recommendation-service/app/services/content_analyzer.py)
  - Calcula afinidad entre el perfil y un contenido.
  - Implementa la similitud de coseno.

- [`src/recommendation-service/app/grpc/clients/history_client.py`](../../src/recommendation-service/app/grpc/clients/history_client.py)
  - Solo consulta `history-service`.

- [`src/recommendation-service/app/grpc/clients/rating_client.py`](../../src/recommendation-service/app/grpc/clients/rating_client.py)
  - Solo consulta `rating-service`.

- [`src/recommendation-service/app/grpc/clients/catalog_client.py`](../../src/recommendation-service/app/grpc/clients/catalog_client.py)
  - Solo consulta `catalog-service`.

- [`src/recommendation-service/app/grpc/server.py`](../../src/recommendation-service/app/grpc/server.py)
  - Solo expone el contrato gRPC del servicio.
![alt text](img/image.png)
---

## O - Open/Closed Principle

El servicio esta abierto a extension, pero cerrado a modificacion innecesaria.

La estrategia actual es **Content-Based Filtering**, pero se puede agregar otra estrategia sin reescribir toda la arquitectura.

### Archivos que pertenecen a O

- [`src/recommendation-service/app/services/interfaces.py`](../../src/recommendation-service/app/services/interfaces.py)
  - Define `RecommendationStrategy` como abstraccion.

- [`src/recommendation-service/app/services/recommendation_engine.py`](../../src/recommendation-service/app/services/recommendation_engine.py)
  - Contiene `ContentBasedStrategy`, una implementacion concreta.
  - En el futuro podria agregarse:
    - `CollaborativeFilteringStrategy`
    - `HybridRecommendationStrategy`
    - `PopularityBoostStrategy`
![alt text](img/image-1.png)
### Ejemplo de extension futura

Sin cambiar la infraestructura gRPC ni los repositorios, se podria crear un nuevo archivo como:

- `src/recommendation-service/app/services/collaborative_strategy.py`

y registrarlo en `main.py` como nueva estrategia.

---

## L - Liskov Substitution Principle

Las implementaciones concretas deben poder sustituir a sus abstracciones sin romper el comportamiento esperado.

### Archivos que pertenecen a L

- [`src/recommendation-service/app/services/interfaces.py`](../../src/recommendation-service/app/services/interfaces.py)
  - Define los contratos base.

- [`src/recommendation-service/app/repositories/history_repo.py`](../../src/recommendation-service/app/repositories/history_repo.py)
  - Implementa `HistoryRepository`.

- [`src/recommendation-service/app/repositories/rating_repo.py`](../../src/recommendation-service/app/repositories/rating_repo.py)
  - Implementa `RatingRepository`.

- [`src/recommendation-service/app/repositories/catalog_repo.py`](../../src/recommendation-service/app/repositories/catalog_repo.py)
  - Implementa `CatalogRepository`.
  ![alt text](img/image-2.png)

### Por que cumple L

Porque `ContentBasedStrategy` trabaja contra interfaces, no contra clases concretas. Entonces podria recibir:

- repositorios gRPC reales
- mocks de pruebas
- repositorios en memoria
- repositorios basados en cache

sin tener que cambiar su logica.

---

## I - Interface Segregation Principle

Las interfaces estan separadas por responsabilidad. Ninguna clase depende de metodos que no necesita.

### Archivo principal de I

- [`src/recommendation-service/app/services/interfaces.py`](../../src/recommendation-service/app/services/interfaces.py)
![alt text](img/image-3.png)
### Interfaces definidas

- `HistoryRepository`
  - `get_recent_history()`

- `RatingRepository`
  - `get_profile_ratings()`

- `CatalogRepository`
  - `get_content_detail()`
  - `search_content_by_genre()`

- `RecommendationStrategy`
  - `recommend()`

### Por que cumple I

Porque cada componente consume solo la interfaz que necesita:

- el motor no necesita metodos de escritura en historial
- el analizador no necesita conocer detalles de gRPC
- los clientes no necesitan logica de recomendacion

---

## D - Dependency Inversion Principle

La logica de alto nivel depende de abstracciones, no de implementaciones concretas.

### Archivos que pertenecen a D

- [`src/recommendation-service/app/services/interfaces.py`](../../src/recommendation-service/app/services/interfaces.py)
  - Contiene las abstracciones.

- [`src/recommendation-service/app/services/recommendation_engine.py`](../../src/recommendation-service/app/services/recommendation_engine.py)
  - La estrategia depende de `HistoryRepository`, `RatingRepository` y `CatalogRepository`.

- [`src/recommendation-service/app/main.py`](../../src/recommendation-service/app/main.py)
  - Hace el ensamblaje de dependencias.
  - Inyecta clientes gRPC dentro de repositorios concretos.

- [`src/recommendation-service/app/repositories/history_repo.py`](../../src/recommendation-service/app/repositories/history_repo.py)
- [`src/recommendation-service/app/repositories/rating_repo.py`](../../src/recommendation-service/app/repositories/rating_repo.py)
- [`src/recommendation-service/app/repositories/catalog_repo.py`](../../src/recommendation-service/app/repositories/catalog_repo.py)
  - Son implementaciones concretas que satisfacen las abstracciones.
![alt text](img/image-4.png)
### Flujo de inversion de dependencias

La dependencia real queda asi:

```text
ContentBasedStrategy
   depende de
HistoryRepository / RatingRepository / CatalogRepository
   y no directamente de
GrpcHistoryRepository / GrpcRatingRepository / GrpcCatalogRepository
```

Eso hace que el motor sea mas facil de:

- probar
- extender
- reemplazar
- desacoplar de gRPC

---

## Resumen rapido

| Principio | Archivo principal |
| --------- | ----------------- |
| **S** | `user_profile_builder.py`, `content_analyzer.py`, `grpc/clients/*.py` |
| **O** | `interfaces.py`, `recommendation_engine.py` |
| **L** | `interfaces.py`, `repositories/*.py` |
| **I** | `interfaces.py` |
| **D** | `interfaces.py`, `recommendation_engine.py`, `main.py` |

---

## Conclusión

El microservicio `recommendation-service` no solo implementa un motor funcional de recomendacion, sino que su estructura interna fue organizada para que:

- cada pieza tenga una responsabilidad clara
- la estrategia se pueda extender sin romper el sistema
- los repositorios puedan sustituirse facilmente
- las interfaces sean pequenas y enfocadas
- la logica principal dependa de abstracciones y no de detalles tecnicos

Eso permite defender que el servicio aplica SOLID de forma real y no solo teorica.
