# notification-service

Este microservicio se encarga de la lógica de negocio correspondiente a notification-service.

## Estructura
- `ddl/`: Scripts de inicialización de la base de datos (Stored Procedures, Triggers, Views, Functions).
- `Dockerfile`: Receta para construir la imagen del servicio.
- `docker-compose.yml`: Orquestación local para levantar el servicio y su DB.

## Ejecución
```bash
docker-compose up -d
```
