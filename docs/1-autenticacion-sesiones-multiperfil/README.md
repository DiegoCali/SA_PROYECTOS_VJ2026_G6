# Documentación de Autenticación, Sesiones y Multiperfil

Este módulo expande el caso de uso **CDU01 - Autenticación, sesiones y multiperfil** identificado en la primera descomposición del core de Quetxal TV.

## Casos de Uso

![casos de uso](./CDU01_Auth_sesiones_multiperfil.svg)

## Diagrama de Secuencias

![secuencias](./secuencias.svg)

El diagrama de secuencia representa el flujo integrado del CDU01: registro de cuenta, solicitud de confirmación de registro, referencia externa a **CDU02 - Gestión de planes y suscripciones**, inicio de sesión, creación de sesión segura, consulta de perfiles, creación de perfil y selección del perfil activo.

## Diagrama de Actividades

![actividades](./actividades.svg)

El diagrama de actividades muestra el flujo de decisión del CDU01 mediante carriles por responsable: Usuario/Visitante, Autenticación sesiones y multiperfil, Notificaciones service, Gestión planes service y Multiperfil service. Incluye las validaciones de registro, suscripción activa, credenciales, sesión activa, límite de perfiles y pertenencia del perfil seleccionado.

## Diagrama de Entidades y Relaciones

![entidad relacion](./entidad-relacion.svg)

El ER del microservicio se limita a las entidades propias de **CDU01 - Autenticación, sesiones y multiperfil**: `usuarios`, `sesiones_usuario` y `perfiles`. La suscripción se mantiene como dependencia externa de **CDU02 - Gestión de planes y suscripciones**, por lo que no se modela como tabla interna de este microservicio.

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

## Subcasos incluidos

| Código | Nombre | Invocado por |
| --- | --- | --- |
| CDU01.9 | Solicitar confirmación de registro | CDU01.1 |
| CDU01.10 | Validar credenciales | CDU01.2, CDU01.4 |
| CDU01.11 | Crear sesión segura | CDU01.2 |
| CDU01.12 | Auditar cambio de credenciales | CDU01.4 |
| CDU01.13 | Validar sesión activa | CDU01.5, CDU01.6, CDU01.7 |
| CDU01.14 | Validar límite de perfiles | CDU01.6 |
| CDU01.15 | Validar pertenencia de perfil | CDU01.7, CDU01.8 |
| CDU01.16 | Activar perfil en sesión | CDU01.8 |

## Caso externo incluido

| Código | Nombre | Invocado por | Justificación |
| --- | --- | --- | --- |
| CDU02 | Gestión de planes y suscripciones | CDU01.1 | La cuenta registrada debe asociarse a una suscripción, y esa suscripción gobierna el acceso general y el límite de perfiles permitidos. |
