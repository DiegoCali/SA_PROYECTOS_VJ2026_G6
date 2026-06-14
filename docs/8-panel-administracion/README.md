# CDU08 - Panel de Administración

Este documento deja por escrito los **cambios de base de datos** relacionados con el panel admin y, sobre todo, el cumplimiento del requisito de **auditoría automática por triggers** en los microservicios relacionales.

## Requisito cubierto

> Cualquier `UPDATE` o `INSERT` hecho por un usuario o administrador debe registrar de forma automática: usuario responsable, timestamp exacto, tabla afectada, estado anterior y estado nuevo en una tabla exclusiva de auditoría.

## Estrategia aplicada

En cada microservicio relacional se agregó una **tabla de auditoría transaccional genérica por servicio** con este formato mínimo:

- `tabla_afectada`
- `usuario_responsable_id`
- `accion` (`INSERT` o `UPDATE`)
- `estado_anterior` en `JSONB`
- `estado_nuevo` en `JSONB`
- `auditado_en`

Y además se agregaron **triggers `AFTER INSERT OR UPDATE`** sobre todas las tablas relacionales funcionales del servicio.

Regla de resolución del usuario responsable:

1. si la capa de aplicación propaga `app.user_id`, se usa ese valor
2. si no existe, el trigger intenta inferirlo desde la fila (`usuario_id`, `perfil_id`, etc.) cuando aplica
3. en tablas puramente administrativas sin usuario propio, el responsable queda ligado a `app.user_id`

## Microservicios relacionales cubiertos

- `auth-service`
- `catalog-service`
- `subscription-service`
- `history-service`
- `rating-service`
- `notification-service`

## 1. auth-service

### Cambios funcionales existentes

- `usuarios.rol` con valores `USER | ADMIN`
- seed de admin por defecto
- `auditoria_credenciales`
- `auditoria_roles_usuario`

### Auditoría transaccional agregada

Nueva tabla:

- `auditoria_transaccional_auth`

Campos:

- `id UUID PRIMARY KEY`
- `tabla_afectada VARCHAR(100)`
- `usuario_responsable_id UUID NULL`
- `accion VARCHAR(10)`
- `estado_anterior JSONB NULL`
- `estado_nuevo JSONB NULL`
- `auditado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()`

Trigger genérico agregado:

- `registrar_auditoria_transaccional_auth()`

Tablas cubiertas con `AFTER INSERT OR UPDATE`:

- `usuarios`
- `sesiones_usuario`
- `perfiles`

Auditorías específicas que se mantienen:

- `auditoria_credenciales`
- `auditoria_roles_usuario`

## 2. catalog-service

### Cambios funcionales existentes

Tabla `contenido` ampliada con:

- `estado_publicacion`
- `fecha_estreno_disponible`
- `publicado_en`
- `creado_en`
- `actualizado_en`
- `eliminado_en`

Estados válidos:

- `borrador`
- `programado`
- `publicado`
- `eliminado`

Además ya existía:

- `auditoria_contenido`
- trigger editorial para transiciones de publicación
- función `publicar_contenido_programado()`

La tabla exclusiva de auditoría editorial de catálogo queda con estos datos clave para el panel administrativo:

- `tabla_afectada`: tabla funcional modificada, por defecto `contenido`
- `contenido_id`: título afectado
- `usuario_admin_id`: administrador responsable
- `accion`: `CREATE | UPDATE | SCHEDULE | PUBLISH | DELETE`
- `estado_anterior`: estado de publicación previo
- `estado_nuevo`: estado de publicación posterior
- `resumen_cambios`: detalle JSONB de metadatos modificados
- `creado_en`: timestamp exacto del evento

### Auditoría transaccional agregada

Nueva tabla:

- `auditoria_transaccional_catalogo`

Trigger genérico agregado:

- `trg_registrar_auditoria_transaccional_catalogo()`

Tablas cubiertas con `AFTER INSERT OR UPDATE`:

- `contenido`
- `generos`
- `contenido_generos`
- `personas`
- `reparto_contenido`
- `temporadas`
- `episodios`

Auditoría específica que se mantiene:

- `auditoria_contenido`

El reporte web de administración consume `GET /api/admin/audit` y muestra explícitamente las columnas `tabla_afectada`, `estado_anterior` y `estado_nuevo`, además de fecha, acción, título y usuario administrador.

### Nota importante

Para operaciones administrativas en catálogo, la aplicación ya empezó a propagar `app.user_id` para que `usuario_responsable_id` quede asociado al admin real en auditoría.

## 3. subscription-service

### Cambios funcionales existentes

- `auditoria_suscripciones`
- triggers de estado y de auditoría de suscripciones
- soporte de `plan_pendiente_id`

### Auditoría transaccional agregada

Nueva tabla:

- `auditoria_transaccional_suscripciones`

Trigger genérico agregado:

- `trg_registrar_auditoria_transaccional_suscripciones()`

Tablas cubiertas con `AFTER INSERT OR UPDATE`:

- `planes`
- `suscripciones`
- `pagos_suscripcion`

Regla extra aplicada:

- en `pagos_suscripcion`, si no viene `app.user_id`, el trigger resuelve el usuario desde `suscripciones.usuario_id`

Auditoría específica que se mantiene:

- `auditoria_suscripciones`

## 4. history-service

### Auditoría transaccional agregada

Nueva tabla:

- `auditoria_transaccional_historial`

Trigger agregado:

- `trg_historial_registrar_auditoria_transaccional()`

Tabla cubierta:

- `historial_reproduccion`

Regla de responsable:

- usa `app.user_id` si existe
- si no, usa `perfil_id`

## 5. rating-service

### Auditoría transaccional agregada

Nueva tabla:

- `auditoria_transaccional_calificaciones`

Trigger agregado:

- `trg_calificaciones_registrar_auditoria_transaccional()`

Tabla cubierta:

- `calificaciones`

Regla de responsable:

- usa `app.user_id` si existe
- si no, usa `perfil_id`

## 6. notification-service

### Auditoría transaccional agregada

Nueva tabla:

- `auditoria_transaccional_notificaciones`

Trigger agregado:

- `fn_registrar_auditoria_transaccional_notificacion()`

Tabla cubierta:

- `notificaciones_correo`

Regla de responsable:

- usa `app.user_id` si existe
- si no, usa `usuario_id`

## 7. Impacto en ER

### Nuevas tablas de auditoría transaccional

- `auth-service.auditoria_transaccional_auth`
- `catalog-service.auditoria_transaccional_catalogo`
- `subscription-service.auditoria_transaccional_suscripciones`
- `history-service.auditoria_transaccional_historial`
- `rating-service.auditoria_transaccional_calificaciones`
- `notification-service.auditoria_transaccional_notificaciones`

### Tablas funcionales ya auditadas

- `usuarios`
- `sesiones_usuario`
- `perfiles`
- `contenido`
- `generos`
- `contenido_generos`
- `personas`
- `reparto_contenido`
- `temporadas`
- `episodios`
- `planes`
- `suscripciones`
- `pagos_suscripcion`
- `historial_reproduccion`
- `calificaciones`
- `notificaciones_correo`


## 8. Rutas protegidas del panel admin

Todas estas rutas pasan por `api-gateway` y requieren sesión válida con `rol = ADMIN`. La validación no depende solo de la interfaz: el gateway valida el token contra `auth-service`, por lo que una llamada externa con `curl`, Postman u otro cliente necesita cookie o Bearer token admin real.

- `POST /api/admin/content`: agregar nuevo contenido
- `PUT /api/admin/content/:id`: actualizar o editar metadatos
- `DELETE /api/admin/content/:id`: eliminar título
- `POST /api/admin/content/:id/schedule`: programar estreno
- `POST /api/admin/content/publish-scheduled`: publicar estrenos programados
- `GET /api/admin/content`: listar contenido para administración
- `GET /api/admin/audit`: consultar tabla de auditoría para reportes

Respuestas esperadas de seguridad:

- sin token: `401`
- token inválido o falsificado: `401`
- usuario autenticado sin rol admin: `403`
- usuario con rol admin: acceso permitido

## 9. Reportes y exportación

El módulo `Reportes y Auditoría` permite:

- consultar acciones administrativas registradas
- filtrar por fecha y tipo de acción
- buscar por título, usuario, acción, tabla afectada o estado
- visualizar `tabla_afectada`, `estado_anterior` y `estado_nuevo` como columnas separadas
- exportar CSV con los campos completos de auditoría
- exportar PDF con los campos principales de auditoría
