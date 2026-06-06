# catalog-service

Este microservicio se encarga de la lógica de negocio correspondiente a catalog-service.

## Estructura
- `ddl/`: Scripts de inicialización de la base de datos (Stored Procedures, Triggers, Views, Functions).
- `Dockerfile`: Receta para construir la imagen del servicio.
- `docker-compose.yml`: Orquestación local para levantar el servicio y su DB.

## 📋 Requisitos Previos

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (Windows)
- [Git](https://git-scm.com/) (opcional)
- Puertos disponibles:
  - `8001` - Microservicio
  - `5433` - PostgreSQL (si ya tienes PostgreSQL local, usamos 5433 para evitar conflictos)

## Cómo levantar el servicio

```bash
# 1. Clonar/Acceder al directorio del microservicio
cd catalog-service

# 2. Construir y levantar los contenedores
docker-compose up --build

# 3. Para ejecutar en segundo plano (detached mode)
docker-compose up --build -d

```

### Detener el contenedor
```sh
# Detener contenedores (mantiene los datos)
docker-compose down

# Detener y eliminar volúmenes (elimina la base de datos)
docker-compose down -v
```

### Endopoints 
```sh
# Obtener todos los géneros
curl http://localhost:8001/api/v1/search/genres

# Buscar contenido por texto
curl "http://localhost:8001/api/v1/search/content?q=inception"

# Filtrar solo series
curl "http://localhost:8001/api/v1/search/content?tipo=serie"

# Búsqueda por género
curl "http://localhost:8001/api/v1/search/content?genero=Drama"

# Obtener opciones de filtro disponibles
curl "http://localhost:8001/api/v1/search/filters"
```