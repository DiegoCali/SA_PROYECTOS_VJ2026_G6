# VISUALIZACIÓN DE CATALOGO, FILTROS Y BUSQUEDA

## Casos de Uso - Búsqueda y Filtrado de Contenido
![texto alternativo](./CDU-Busqueda-filtro.svg)
### CDU0.1-: Realizar búsqueda de contenido

| Elemento | Descripción |
|----------|-------------|
| **Actores** | Usuario autenticado (con perfil activo) |
| **Propósito** | Permitir al usuario encontrar contenido multimedia (películas o series) mediante palabras clave. |
| **Precondición** | El usuario ha iniciado sesión y tiene un perfil seleccionado. |
| **Postcondición** | Se muestra una lista de resultados que coinciden con el texto de búsqueda. 
| **Flujo principal** | 1. El usuario ingresa una cadena de texto (título, actor, género, etc.) en el campo de búsqueda.<br>2. El sistema envía la solicitud al API Gateway.<br>3. El API Gateway redirige al microservicio de catálogo.<br>4. El sistema retorna los resultados coincidentes.<br>5. El usuario visualiza la lista de resultados. 
|**Flujo alternativo** | 4a. No hay coincidencias → El sistema muestra "No se encontraron resultados". |


---

<br>

### CDU03.2: Filtrar catálogo por categorías y géneros

| Elemento | Descripción |
|----------|-------------|
| **Actores** | Usuario autenticado (con perfil activo) |
| **Propósito** | Refinar la visualización del catálogo aplicando filtros estructurales. |
| **Precondición** | El usuario está en la vista de catálogo o resultados de búsqueda. |
| **Postcondición** | Se muestra el catálogo filtrado según los criterios seleccionados. |
| **Flujo principal** | 1. El usuario selecciona uno o más filtros (categoría: película/serie; género: acción, comedia, etc.).<br>2. El sistema envía los filtros al API Gateway.<br>3. El microservicio de catálogo aplica los filtros mediante consultas parametrizadas.<br>4. Se actualiza la vista con el contenido filtrado. |

---

<br>

### CDU03.3: Visualizar detalle de contenido

| Elemento | Descripción |
|----------|-------------|
| **Actores** | Usuario autenticado (con perfil activo) |
| **Propósito** | Mostrar información completa de una película o serie seleccionada. |
| **Precondición** | El usuario ha realizado una búsqueda o filtro previo y selecciona un título. |
| **Postcondición** | El sistema presenta la ficha técnica y el reparto. |
| **Flujo principal** | 1. El usuario hace clic en un elemento del catálogo.<br>2. El microservicio de catálogo consulta la vista de "ficha técnica" y la lista de actores.<br>3. El sistema muestra título, año, sinopsis, género, duración, actores/reparto y `clasificacion_edad`. |
|

<br>

## Clasificación de edad y control parental

El catálogo es la fuente de verdad para la clasificación de contenido usada por control parental. El campo `clasificacion_edad` pertenece a la entidad `Contenido` y debe manejarse como dominio estricto:

| Campo | Dominio permitido | Uso |
|-------|-------------------|-----|
| `clasificacion_edad` | `G`, `PG`, `PG-13`, `R` | Clasifica contenido multimedia para búsqueda, detalle, administración y validación parental antes de reproducir. |

No se crea tabla adicional para clasificaciones. El ER de búsqueda/catálogo ya contiene `clasificacion_edad`; solo debe documentarse su dominio. Cualquier valor fuera de `G | PG | PG-13 | R` se considera inválido para creación, edición y exposición consistente del catálogo.

## Diagrama Entidad-realcion
![texto alternativo](./ER_busqueda-filtro.svg)
<br>

## Diagrama de actividades
![texto alternativo](./act-Busqueda-filtro.svg)

<br>

## Diagrama de Secuencia
![texto alternativo](./secuencia-Busqueda-Filtro.svg)
