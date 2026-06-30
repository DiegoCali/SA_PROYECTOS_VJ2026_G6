# Documentación de Autenticación, Sesiones y Multiperfil

Este módulo expande el caso de uso **CDU01 - Autenticación, sesiones y multiperfil** identificado en la primera descomposición del core de Quetxal TV.

Para documentarlo con mayor claridad, el CDU expandido quedó separado en dos diagramas de casos de uso: uno para **auth/sesiones** y otro para **multiperfil**.

## Casos de Uso

### Auth y sesiones

![casos de uso auth](./CDU01_Auth_sesiones.svg)

### Multiperfil

![casos de uso multiperfil](./CDU01_Multiperfil.svg)

## Diagrama de Secuencias

### Auth y sesiones

![secuencias auth](./secuencias_auth_sesiones.svg)

### Multiperfil

![secuencias multiperfil](./secuencias_multiperfil.svg)

### Mantenimiento programado

![secuencia mantenimiento cronjob](./secuencia_mantenimiento_cronjob.svg)

Los diagramas de secuencia separan el flujo de **auth/sesiones**, **multiperfil** y **mantenimiento programado**. En `auth/sesiones` se documentan registro, confirmación, referencia externa a **CDU02 - Gestión de planes y suscripciones**, inicio de sesión, creación de sesión segura, cierre de sesión y actualización de credenciales.

En `multiperfil` se documentan consulta de perfiles, creación de perfil, selección del perfil activo y configuración de PIN parental, conectando explícitamente la validación de sesión con **Autenticación y sesiones service** y las operaciones de perfiles con **Multiperfil service**.

En `mantenimiento programado`, el `CronJob` crea el `Job Pod`, ejecuta el script de limpieza y este delega la eliminación permanente a `purgar_usuarios_inactivos()`, evitando consultas directas de depuración desde el código de aplicación.

## Diagrama de Actividades

### Auth y sesiones

![actividades auth](./actividades_auth_sesiones.svg)

### Multiperfil

![actividades multiperfil](./actividades_multiperfil.svg)

### Mantenimiento programado

![actividad mantenimiento cronjob](./actividad_mantenimiento_cronjob.svg)

Los diagramas de actividades separan las decisiones de **auth/sesiones**, **multiperfil** y **mantenimiento programado** por carril responsable. En `auth/sesiones` se cubren registro, confirmación, referencia a suscripción, inicio/cierre de sesión y actualización de credenciales.

En `multiperfil` se cubren consulta de perfiles, creación de perfil y selección del perfil activo, con validación de sesión, validación de límite y validación de pertenencia del perfil antes de activarlo en la sesión.

En `mantenimiento programado`, la actividad inicia con Kubernetes, carga configuración segura desde `ConfigMap` y `Secret`, invoca la función de base de datos, elimina permanentemente las cuentas candidatas por lote y registra el resultado del proceso.

## Diagrama de Entidades y Relaciones

![entidad relacion](./entidad-relacion.svg)

El ER del microservicio se limita a las entidades propias de **CDU01 - Autenticación, sesiones y multiperfil**: `usuarios`, `sesiones_usuario` y `perfiles`. La tabla `perfiles` almacena `pin_parental_hash` como valor opcional para control parental; el PIN de 4 dígitos se guarda únicamente como hash y nunca se expone al cliente. La suscripción se mantiene como dependencia externa de **CDU02 - Gestión de planes y suscripciones**, por lo que no se modela como tabla interna de este microservicio. La depuración no agrega tablas; se apoya en la función `purgar_usuarios_inactivos()` documentada en los diagramas de mantenimiento.

## Alcance del CDU expandido

El caso de uso cubre el ciclo de acceso a la plataforma, la persistencia de sesiones seguras y la administración de perfiles independientes dentro de una cuenta.

La suscripción se maneja a nivel de cuenta, no por perfil. Por eso el diagrama referencia como caso externo a **CDU02 - Gestión de planes y suscripciones**, incluido desde el registro cuando la cuenta debe quedar asociada a una suscripción para utilizar la plataforma.

### Actores

| Actor | Rol |
| --- | --- |
| Visitante | Persona no autenticada que puede registrarse o iniciar sesión. |
| Usuario | Cuenta autenticada que administra credenciales, sesiones y perfiles. |

## Descripción de Casos de Uso

### CDU01.1: Registrarse

| Campo | Detalle |
| ----- | ------- |
| **Nombre** | Registrarse |
| **Código** | CDU01.1 |
| **Actores** | Visitante |
| **Descripción** | El visitante crea una cuenta en Quetxal TV usando nombre, correo y contraseña. |
| **Precondiciones** | El visitante no posee una sesión activa. |
| **PostCondiciones** | Se crea una cuenta de usuario, se solicita el envío del correo de confirmación y la cuenta continúa hacia la gestión de planes y suscripciones. |
| **Flujo principal** | 1. El visitante solicita crear una cuenta.<br>2. El sistema valida los datos de registro.<br>3. El sistema verifica que el correo no esté registrado.<br>4. El sistema almacena la contraseña como hash.<br>5. El sistema crea la cuenta de usuario.<br>6. Se ejecuta **CDU01.9 Solicitar confirmación de registro**.<br>7. Se ejecuta **CDU02 Gestión de planes y suscripciones** para asociar la cuenta a una suscripción. |
| **Flujo alterno** | **A1 - Correo ya registrado**: El sistema rechaza el registro e informa que el correo ya existe.<br>**A2 - Datos inválidos**: El sistema solicita corregir los campos incompletos o no válidos. |
| **Reglas de negocio** | RN01: Cada correo debe identificar una única cuenta.<br>RN02: La contraseña nunca se almacena en texto plano.<br>RN03: La suscripción pertenece a la cuenta y no a los perfiles individuales. |
| **Reglas de calidad** | RC01: El registro debe responder en menos de 2 segundos bajo carga normal, según RNF-13. |

### CDU01.2: Iniciar sesión

| Campo | Detalle |
| ----- | ------- |
| **Nombre** | Iniciar sesión |
| **Código** | CDU01.2 |
| **Actores** | Visitante |
| **Descripción** | El visitante ingresa credenciales válidas para obtener una sesión segura. |
| **Precondiciones** | La cuenta existe y se encuentra activa. |
| **PostCondiciones** | Se crea una sesión activa y el usuario puede seleccionar un perfil. |
| **Flujo principal** | 1. El visitante ingresa correo y contraseña.<br>2. Se ejecuta **CDU01.10 Validar credenciales**.<br>3. Se ejecuta **CDU01.11 Crear sesión segura**.<br>4. El sistema devuelve la sesión mediante cookie segura o token controlado.<br>5. El sistema muestra los perfiles disponibles para la cuenta. |
| **Flujo alterno** | **A1 - Credenciales incorrectas**: El sistema rechaza el acceso.<br>**A2 - Cuenta inactiva**: El sistema bloquea el inicio de sesión. |
| **Reglas de negocio** | RN01: Solo usuarios activos pueden iniciar sesión.<br>RN02: La sesión debe asociarse al usuario autenticado. |
| **Reglas de calidad** | RC01: Las cookies de sesión deben usar `HttpOnly`, `Secure` y política `SameSite`, según RNF-08. |

### CDU01.3: Cerrar sesión

| Campo | Detalle |
| ----- | ------- |
| **Nombre** | Cerrar sesión |
| **Código** | CDU01.3 |
| **Actores** | Usuario |
| **Descripción** | El usuario finaliza su sesión activa. |
| **Precondiciones** | El usuario tiene una sesión vigente. |
| **PostCondiciones** | La sesión queda revocada y no puede reutilizarse. |
| **Flujo principal** | 1. El usuario solicita cerrar sesión.<br>2. El sistema localiza la sesión activa.<br>3. El sistema marca la sesión como revocada.<br>4. El sistema elimina o invalida la cookie/token del cliente. |
| **Flujo alterno** | **A1 - Sesión expirada**: El sistema limpia el estado local y finaliza sin cambios adicionales. |
| **Reglas de negocio** | RN01: Una sesión revocada no debe ser aceptada en futuras validaciones. |
| **Reglas de calidad** | RC01: La revocación debe propagarse al API Gateway mediante validación centralizada. |

### CDU01.4: Actualizar credenciales

| Campo | Detalle |
| ----- | ------- |
| **Nombre** | Actualizar credenciales |
| **Código** | CDU01.4 |
| **Actores** | Usuario |
| **Descripción** | El usuario cambia sus datos de acceso, como correo o contraseña. |
| **Precondiciones** | El usuario inició sesión y confirma su identidad. |
| **PostCondiciones** | Las credenciales quedan actualizadas y auditadas. |
| **Flujo principal** | 1. El usuario abre la administración de cuenta.<br>2. El usuario ingresa las nuevas credenciales.<br>3. Se ejecuta **CDU01.10 Validar credenciales** para confirmar la identidad actual.<br>4. El sistema actualiza los datos de acceso.<br>5. Se ejecuta **CDU01.12 Auditar cambio de credenciales**. |
| **Flujo alterno** | **A1 - Confirmación inválida**: El sistema rechaza el cambio.<br>**A2 - Correo nuevo ya utilizado**: El sistema rechaza la actualización. |
| **Reglas de negocio** | RN01: Todo cambio de credenciales debe quedar registrado para auditoría. |
| **Reglas de calidad** | RC01: La auditoría se respalda mediante trigger de base de datos, según RNF-19. |

### CDU01.5: Consultar perfiles

| Campo | Detalle |
| ----- | ------- |
| **Nombre** | Consultar perfiles |
| **Código** | CDU01.5 |
| **Actores** | Usuario |
| **Descripción** | El usuario visualiza los perfiles asociados a su cuenta. |
| **Precondiciones** | El usuario tiene una sesión activa. |
| **PostCondiciones** | Se muestran únicamente los perfiles pertenecientes a la cuenta autenticada. |
| **Flujo principal** | 1. El usuario accede a la pantalla de perfiles.<br>2. Se ejecuta **CDU01.13 Validar sesión activa**.<br>3. El sistema consulta los perfiles de la cuenta.<br>4. El sistema muestra nombre visible, avatar y nivel de madurez de cada perfil. |
| **Flujo alterno** | **A1 - Sin perfiles**: El sistema ofrece crear el primer perfil. |
| **Reglas de negocio** | RN01: No se muestran perfiles de otras cuentas. |
| **Reglas de calidad** | RC01: La identidad se propaga y valida mediante JWT, según RNF-07. |

### CDU01.6: Crear perfil

| Campo | Detalle |
| ----- | ------- |
| **Nombre** | Crear perfil |
| **Código** | CDU01.6 |
| **Actores** | Usuario |
| **Descripción** | El usuario crea un nuevo perfil dentro de su cuenta. |
| **Precondiciones** | El usuario tiene sesión activa, la cuenta posee una suscripción activa y no ha alcanzado el límite de perfiles. |
| **PostCondiciones** | El nuevo perfil queda asociado a la cuenta autenticada. |
| **Flujo principal** | 1. El usuario solicita crear perfil.<br>2. Se ejecuta **CDU01.13 Validar sesión activa**.<br>3. Se ejecuta **CDU01.14 Validar límite de perfiles**.<br>4. El usuario ingresa nombre visible, avatar y nivel de madurez.<br>5. El sistema crea el perfil. |
| **Flujo alterno** | **A1 - Límite alcanzado**: El sistema rechaza la creación porque la cuenta ya tiene cinco perfiles. |
| **Reglas de negocio** | RN01: Una cuenta puede tener como máximo cinco perfiles.<br>RN02: El límite de perfiles se valida sobre la cuenta propietaria, no sobre cada perfil individual. |
| **Reglas de calidad** | RC01: El límite debe ser validado por el servicio, no solo por la interfaz. |

### CDU01.7: Modificar o eliminar perfil

| Campo | Detalle |
| ----- | ------- |
| **Nombre** | Modificar o eliminar perfil |
| **Código** | CDU01.7 |
| **Actores** | Usuario |
| **Descripción** | El usuario actualiza datos de un perfil o lo elimina de su cuenta. |
| **Precondiciones** | El perfil pertenece a la cuenta autenticada. |
| **PostCondiciones** | El perfil queda actualizado o eliminado según la operación solicitada. |
| **Flujo principal** | 1. El usuario selecciona un perfil para administrarlo.<br>2. Se ejecuta **CDU01.13 Validar sesión activa**.<br>3. Se ejecuta **CDU01.15 Validar pertenencia de perfil**.<br>4. El usuario modifica datos o confirma la eliminación.<br>5. El sistema aplica el cambio solicitado. |
| **Flujo alterno** | **A1 - Perfil no pertenece a la cuenta**: El sistema rechaza la operación.<br>**A2 - Eliminación no confirmada**: El sistema cancela la operación. |
| **Reglas de negocio** | RN01: Un usuario solo puede administrar perfiles de su propia cuenta. |
| **Reglas de calidad** | RC01: El aislamiento entre perfiles debe preservarse según RNF-11. |

### CDU01.8: Seleccionar perfil

| Campo | Detalle |
| ----- | ------- |
| **Nombre** | Seleccionar perfil |
| **Código** | CDU01.8 |
| **Actores** | Usuario |
| **Descripción** | El usuario elige el perfil activo para navegar, calificar y reproducir contenido. |
| **Precondiciones** | El usuario inició sesión y existen perfiles asociados a la cuenta. |
| **PostCondiciones** | El perfil seleccionado queda activo en la sesión. |
| **Flujo principal** | 1. El usuario selecciona un perfil disponible.<br>2. Se ejecuta **CDU01.15 Validar pertenencia de perfil**.<br>3. Se ejecuta **CDU01.16 Activar perfil en sesión**.<br>4. El sistema carga el contexto independiente del perfil. |
| **Flujo alterno** | **A1 - Perfil inválido**: El sistema no activa el perfil y solicita elegir uno válido. |
| **Reglas de negocio** | RN01: Historial, preferencias y calificaciones se aíslan por perfil. |
| **Reglas de calidad** | RC01: Ningún perfil debe acceder a información privada de otro perfil, según RNF-11. |

### CDU01.18: Configurar PIN parental

| Campo | Detalle |
| ----- | ------- |
| **Nombre** | Configurar PIN parental |
| **Código** | CDU01.18 |
| **Actores** | Usuario |
| **Descripción** | El usuario configura o elimina un PIN parental restrictivo para un perfil específico, especialmente perfiles infantiles. |
| **Precondiciones** | El usuario tiene sesión activa y el perfil pertenece a su cuenta. |
| **PostCondiciones** | El perfil queda con PIN parental hasheado o sin PIN parental, según la operación solicitada. |
| **Flujo principal** | 1. El usuario abre la administración del perfil.<br>2. Se ejecuta **CDU01.13 Validar sesión activa**.<br>3. Se ejecuta **CDU01.15 Validar pertenencia de perfil**.<br>4. El usuario ingresa un PIN de 4 dígitos o solicita eliminarlo.<br>5. El sistema valida el formato del PIN.<br>6. El sistema guarda el hash del PIN o limpia `pin_parental_hash`. |
| **Flujo alterno** | **A1 - PIN inválido**: El sistema rechaza valores que no tengan exactamente 4 dígitos.<br>**A2 - Perfil no pertenece a la cuenta**: El sistema rechaza la operación. |
| **Reglas de negocio** | RN01: El PIN parental es opcional por perfil.<br>RN02: El PIN debe contener exactamente 4 dígitos.<br>RN03: El PIN nunca se almacena ni se devuelve en texto plano. |
| **Reglas de calidad** | RC01: El hash del PIN debe generarse en backend y la respuesta nunca debe incluir `pin_parental_hash`. |

## Subcasos incluidos

| Código | Nombre | Invocado por |
| --- | --- | --- |
| CDU01.9 | Solicitar confirmación de registro | CDU01.1 |
| CDU01.10 | Validar credenciales | CDU01.2, CDU01.4 |
| CDU01.11 | Crear sesión segura | CDU01.2 |
| CDU01.12 | Auditar cambio de credenciales | CDU01.4 |
| CDU01.13 | Validar sesión activa | CDU01.5, CDU01.6, CDU01.7, CDU01.18, CDU01.19 |
| CDU01.14 | Validar límite de perfiles | CDU01.6 |
| CDU01.15 | Validar pertenencia de perfil | CDU01.7, CDU01.8, CDU01.18, CDU01.19 |
| CDU01.16 | Activar perfil en sesión | CDU01.8 |
| CDU01.17 | Depurar cuentas inactivas | CronJob de mantenimiento |
| CDU01.19 | Validar acceso parental | Reproducción de contenido restringido |

## Subcasos: tablas individuales

### CDU01.9 — Solicitar confirmación de registro

| Campo | Detalle |
| --- | --- |
| Propósito | Enviar correo con token de confirmación para validar la propiedad del email (invocado por `CDU01.1`). |
| Actores | Visitante; `auth-service`; `notification-service`. |
| Precondiciones | Cuenta creada en estado "pendiente" o "sin confirmar"; correo válido. |
| Postcondiciones | Token de confirmación creado y enviado; cuenta inactiva hasta confirmar. |
| Flujo principal | 1. `auth-service` genera token con TTL.<br>2. Registra token (o huella) en BD.<br>3. Solicita a `notification-service` enviar correo con `/confirm?token=…`.<br>4. Usuario confirma mediante enlace y cuenta se activa. |
| Flujos alternos | Token expirado → reenvío; correo no entregado → reintentos y notificación. |
| Reglas de negocio | Token expira (p. ej. 24 h); no permitir acciones de cuenta hasta confirmar. |
| Seguridad | Token no predecible; enlaces HTTPS; limitar reenvíos/rate limiting. |

### CDU01.10 — Validar credenciales

| Campo | Detalle |
| --- | --- |
| Propósito | Verificar identidad en inicio de sesión o antes de cambios de credenciales. |
| Actores | Visitante/Usuario; `auth-service`. |
| Precondiciones | Usuario existe y contraseña almacenada como hash. |
| Postcondiciones | Resultado de validación; en éxito, permitir continuar con el flujo invocante. |
| Flujo principal | 1. Cliente envía correo + contraseña.<br>2. `auth-service` busca usuario y verifica estado.<br>3. Compara contraseña con hash (bcrypt/argon2) de forma segura. |
| Flujos alternos | Credenciales incorrectas → rechazo genérico (401/403); intentos repetidos → bloqueo temporal. |
| Reglas de negocio | Solo cuentas activas pueden iniciar sesión; registrar intentos fallidos. |
| Seguridad | Hashing fuerte; comparaciones resistentes a timing attacks; no revelar existencia de emails. |

### CDU01.11 — Crear sesión segura

| Campo | Detalle |
| --- | --- |
| Propósito | Generar y persistir una sesión segura y entregar cookie o token seguro. |
| Actores | `auth-service`; API Gateway; cliente. |
| Precondiciones | Credenciales validadas y cuenta activa. |
| Postcondiciones | Registro en `sesiones_usuario`; cliente recibe cookie `HttpOnly; Secure; SameSite` o token con refresh. |
| Flujo principal | 1. Crear registro de sesión (`id_sesion`, `user_id`, `issued_at`, `expires_at`, `revoked=false`).<br>2. Emitir token/cookie asociado.<br>3. Entregar al cliente. |
| Flujos alternos | Persistencia falla → 5xx; política sobre sesiones concurrentes (permitir/revocar). |
| Reglas de negocio | Cookies `HttpOnly`/`Secure`/`SameSite`; sesiones revocadas no deben aceptarse. |
| Seguridad | Mitigaciones CSRF; fingerprinting mínimo (IP/UA); refresh tokens y revocación. |

### CDU01.12 — Auditar cambio de credenciales

| Campo | Detalle |
| --- | --- |
| Propósito | Registrar cambios sensibles (correo/contraseña) para trazabilidad y cumplimiento. |
| Actores | Usuario; `auth-service`; BD (triggers/tabla de auditoría). |
| Precondiciones | Usuario autenticado y verificado. |
| Postcondiciones | Evento de auditoría registrado con detalles del cambio. |
| Flujo principal | 1. Validar identidad (contraseña actual o MFA).<br>2. Actualizar credenciales (hash nuevo).<br>3. Registrar evento en `audit_cred_changes` o mediante trigger. |
| Flujos alternos | Correo nuevo en uso → rechazo; falta de confirmación → rechazo. |
| Reglas de negocio | Todo cambio debe registrarse; no almacenar valores en texto plano. |
| Seguridad | Triggers DB para inmutabilidad si se requiere; cifrado y control de acceso en la tabla de auditoría. |

### CDU01.13 — Validar sesión activa

| Campo | Detalle |
| --- | --- |
| Propósito | Confirmar que la sesión presentada es válida, no revocada y no expirada (invocado por otros subcasos). |
| Actores | API Gateway; `auth-service`; servicios consumidores (`multiperfil service`, etc.). |
| Precondiciones | Petición contiene cookie o token identificador de sesión. |
| Postcondiciones | Si es válida, se propaga identidad y claims; si no, 401. |
| Flujo principal | 1. API Gateway extrae token/cookie y solicita validación a `auth-service`.<br>2. `auth-service` verifica `sesiones_usuario` (`revoked=false`, `expires_at`).<br>3. Devuelve `user_id` y claims si es válido. |
| Flujos alternos | Sesión expirada/revocada → 401 y limpieza del cliente. |
| Reglas de negocio | Validación centralizada en API Gateway para coherencia. |
| Seguridad | Cache con TTL corto; revocación debe ser efectiva inmediatamente. |

### CDU01.14 — Validar límite de perfiles

| Campo | Detalle |
| --- | --- |
| Propósito | Asegurar que la cuenta no exceda el número máximo de perfiles permitido por la suscripción. |
| Actores | Usuario; `multiperfil service`; `subscription-service` (CDU02). |
| Precondiciones | Cuenta autenticada con suscripción activa. |
| Postcondiciones | Permitir o rechazar la creación según el límite del plan. |
| Flujo principal | 1. Validar sesión (CDU01.13).<br>2. Consultar `subscription-service` para obtener límite.<br>3. Contar perfiles existentes y comparar con límite. |
| Flujos alternos | `subscription-service` no disponible → fallback policy; condiciones de carrera → usar transacción/lock. |
| Reglas de negocio | Límite aplica por cuenta (máx. 5 por defecto). |
| Seguridad | Validar límite en backend; operaciones idempotentes/atomizadas para evitar condiciones de carrera. |

### CDU01.15 — Validar pertenencia de perfil

| Campo | Detalle |
| --- | --- |
| Propósito | Garantizar que solo el propietario de la cuenta pueda modificar/activar/eliminar un perfil. |
| Actores | Usuario; `multiperfil service`; `auth-service`. |
| Precondiciones | Usuario autenticado y `profile_id` objetivo presente. |
| Postcondiciones | Si pertenece → operación permitida; si no → 403 Forbidden. |
| Flujo principal | 1. Validar sesión y obtener `account_id`.<br>2. Consultar `perfiles` y verificar `perfiles.account_id == account_id`.<br>3. Proceder si coincide. |
| Flujos alternos | Perfil no existe → 404; perfil eliminado → 404/410. |
| Reglas de negocio | Solo el dueño puede administrar sus perfiles. |
| Seguridad | Minimizar datos en respuestas de fallo; loguear accesos inválidos. |

### CDU01.16 — Activar perfil en sesión

| Campo | Detalle |
| --- | --- |
| Propósito | Asignar un `profile_id` como activo para la sesión actual y propagar ese contexto a los servicios consumidores. |
| Actores | Usuario; `multiperfil service`; `auth-service`; API Gateway; servicios consumidores (`history-service`, `rating-service`, etc.). |
| Precondiciones | Usuario autenticado y perfil pertenece a la cuenta (CDU01.15). |
| Postcondiciones | `sesiones_usuario.active_profile_id` actualizado o token con claim `profile_id` emitido; servicios reciben el contexto. |
| Flujo principal | 1. Validar sesión (CDU01.13) y pertenencia (CDU01.15).<br>2. Actualizar sesión o emitir token con claim `profile_id`.<br>3. Confirmar al cliente y propagar `profile_id`. |
| Flujos alternos | Perfil inválido → 400/404; error de persistencia → 5xx. |
| Reglas de negocio | Historial, preferencias y calificaciones se aíslan por `profile_id`. |
| Seguridad | Propagar `profile_id` en claims firmados o headers internos; validar ownership en backend por cada request si procede. |

### CDU01.17 — Depurar cuentas inactivas

| Campo | Detalle |
| --- | --- |
| Propósito | Eliminar permanentemente cuentas de usuario sin actividad reciente mediante una tarea programada. |
| Actores | `CronJob` de Kubernetes; `auth-service`; PostgreSQL. |
| Precondiciones | La cuenta no es `ADMIN` y su última sesión, o su fecha de creación si nunca inició sesión, supera el umbral configurado. |
| Postcondiciones | La cuenta se elimina de `usuarios`; las sesiones, perfiles y auditorías locales asociadas se eliminan por cascada. |
| Flujo principal | 1. Kubernetes ejecuta el `CronJob` de mantenimiento.<br>2. El script llama la función `purgar_usuarios_inactivos` en la base de datos de `auth-service`.<br>3. PostgreSQL selecciona y elimina permanentemente los candidatos por lote.<br>4. El job escribe en logs el umbral, candidatos y eliminados. |
| Flujos alternos | Sin candidatos → termina sin cambios; `AUTH_CLEANUP_DRY_RUN=true` → reporta candidatos sin eliminar; error de BD → rollback y job fallido. |
| Reglas de negocio | Los usuarios `ADMIN` nunca se purgan. La ventana por defecto es de 7 días y se configura con `AUTH_CLEANUP_INACTIVE_DAYS`. |
| Seguridad | La tarea no expone endpoints públicos, usa los mismos `ConfigMap`/`Secret` del `auth-service` y encapsula la consulta/eliminación en función de base de datos. |

### CDU01.19 — Validar acceso parental

| Campo | Detalle |
| --- | --- |
| Propósito | Validar si el perfil activo puede reproducir contenido restringido o si debe introducir PIN parental. |
| Actores | Usuario; API Gateway; `auth-service`; servicio consumidor de reproducción. |
| Precondiciones | Usuario autenticado, perfil activo y clasificación de contenido conocida. |
| Postcondiciones | Acceso permitido si el contenido es apto o el PIN coincide; acceso bloqueado si el PIN falta o es incorrecto. |
| Flujo principal | 1. El servicio consumidor solicita validar acceso parental para el contenido.<br>2. Se ejecuta **CDU01.13 Validar sesión activa**.<br>3. Se ejecuta **CDU01.15 Validar pertenencia de perfil**.<br>4. El sistema revisa si el perfil requiere PIN para la clasificación solicitada.<br>5. Si corresponde, compara el PIN ingresado contra `pin_parental_hash`.<br>6. Devuelve decisión de acceso sin exponer el hash. |
| Flujos alternos | Perfil sin PIN parental → acceso según política de madurez; PIN incorrecto → bloqueo de reproducción; perfil inválido → 403/404. |
| Reglas de negocio | La reproducción de contenido no apto para perfiles infantiles requiere PIN parental correcto. |
| Seguridad | Comparación de PIN en backend; hash nunca viaja al cliente ni a servicios no autorizados. |

## Caso externo incluido

| Código | Nombre | Invocado por | Justificación |
| --- | --- | --- | --- |
| CDU02 | Gestión de planes y suscripciones | CDU01.1 | La cuenta registrada debe asociarse a una suscripción, y esa suscripción gobierna el acceso general y el límite de perfiles permitidos. |
