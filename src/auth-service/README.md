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

## Mantenimiento programado de cuentas inactivas

El servicio incluye un proceso de mantenimiento para purgar permanentemente cuentas de usuario inactivas. La tarea se ejecuta en Kubernetes como `CronJob` usando la misma imagen de `auth-service` y el comando:

```bash
node dist/maintenance/run-inactive-user-cleanup.js
```

La depuración llama la función PostgreSQL `purgar_usuarios_inactivos(p_inactive_days, p_batch_size, p_dry_run)`. La función elimina cuentas con `rol <> 'ADMIN'`, estado `ACTIVO` o `INACTIVO`, y última actividad mayor al umbral configurado. La última actividad se calcula con `MAX(sesiones_usuario.create_at)`; si la cuenta nunca inició sesión, se usa `usuarios.create_at`. Al ejecutar `DELETE FROM usuarios`, PostgreSQL elimina por cascada las sesiones, perfiles y auditorías locales relacionadas.

Variables:

| Variable | Valor base | Uso |
|---|---:|---|
| `AUTH_CLEANUP_INACTIVE_DAYS` | `7` | Días sin actividad requeridos para purgar la cuenta. |
| `AUTH_CLEANUP_BATCH_SIZE` | `100` | Máximo de cuentas eliminadas por ejecución. |
| `AUTH_CLEANUP_DRY_RUN` | `false` | Si es `true`, reporta candidatos sin eliminar. |

Verificación rápida:

```sql
SELECT id, correo, estado, create_at
FROM usuarios
WHERE correo = 'usuario-inactivo@example.com';
```

Si el cronjob purgó la cuenta, la consulta no debe retornar filas.

## Ejecución
```bash
docker-compose up -d
```

Para compilar localmente:

```bash
npm install
npm run build
```
