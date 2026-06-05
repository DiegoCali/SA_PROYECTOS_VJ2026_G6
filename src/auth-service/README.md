# auth-service

Microservicio TypeScript/NestJS para **CDU01 - Autenticación, sesiones y multiperfil**.

Expone operaciones gRPC para registro, inicio de sesión, validación de JWT, cierre de sesión, actualización de credenciales y administración de perfiles de cuenta.

## Estructura
- `src/`: Código NestJS del microservicio.
- `src/auth/`: Controlador gRPC, lógica de negocio, clientes gRPC salientes y acceso a PostgreSQL.
- `src/proto/`: Copia local de contratos Protocol Buffers sincronizada desde `src/protobufs`.
- `ddl/`: Scripts de inicialización de la base de datos (Stored Procedures, Triggers, Views, Functions).
- `Dockerfile`: Receta para construir la imagen del servicio.
- `docker-compose.yml`: Orquestación local para levantar el servicio y su DB.

## Contratos gRPC

- Contrato público del servicio: `../protobufs/auth.proto`.
- Comunicación hacia notificaciones: `../protobufs/auth-service-notification-service/notification.proto`.
- Comunicación hacia suscripciones: `../protobufs/auth-service-subscription-service/subscription.proto`.

## Persistencia propia

Tablas internas:

- `usuarios`
- `sesiones_usuario`
- `perfiles`
- `auditoria_credenciales`

La suscripción de la cuenta pertenece al servicio de planes y suscripciones. Auth la consulta por gRPC para validar que la cuenta pueda crear perfiles, pero no guarda tablas de suscripción propias.

## Ejecución
```bash
docker-compose up -d
```

Para compilar localmente:

```bash
npm install
npm run build
```
