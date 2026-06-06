# Documentación de Caso de Uso Extendido

Esta carpeta corresponde al caso de uso extendido **CDU07 - Gestión de notificaciones por correo**.

## Estructura de la carpeta

En esta carpeta se incluyen los diagramas del módulo. Cada diagrama debe conservar su archivo editable crudo (`.drawio`) y su versión exportada en vector (`.svg`):

- **Diagramas de Casos de Uso**
- **Diagramas de Actividades**
- **Diagramas de Secuencias**
- **Diagramas de Entidad-Relación** (por cada microservicio involucrado)

## Diagramas del módulo

### Diagramas disponibles

- **Casos de Uso**
  - Archivo editable: [casos_de_uso.drawio](./casos_de_uso.drawio)
  - Archivo exportado: [casos_de_uso.svg](./casos_de_uso.svg)
- **Diagrama de Actividades**
  - Archivo editable: [actividad_notificaciones_correo.drawio](./actividad_notificaciones_correo.drawio)
  - Archivo exportado: [actividad_notificaciones_correo.svg](./actividad_notificaciones_correo.svg)
- **Diagrama de Secuencias**
  - Archivo editable: [secuencia_notificaciones_correo.drawio](./secuencia_notificaciones_correo.drawio)
  - Archivo exportado: [secuencia_notificaciones_correo.svg](./secuencia_notificaciones_correo.svg)
- **Diagrama Entidad-Relación**
  - Archivo editable: [er_notificaciones_correo.drawio](./er_notificaciones_correo.drawio)
  - Archivo exportado: [er_notificaciones_correo.svg](./er_notificaciones_correo.svg)

## CDU07 - Gestión de Notificaciones por Correo

### Diagrama de Casos de Uso

![](./casos_de_uso.svg)

### Diagrama de Actividades

![](./actividad_notificaciones_correo.svg)

### Diagrama de Secuencias

![](./secuencia_notificaciones_correo.svg)

### Diagrama Entidad-Relación

![](./er_notificaciones_correo.svg)

### Modelo de base de datos del microservicio

Según `../base_datos_normalizada.md`, el microservicio de notificaciones solo requiere persistir la trazabilidad de los correos procesados. La tabla `usuarios` aparece en el diagrama únicamente como referencia externa al `auth-service`.

| Entidad | Responsabilidad |
| ------- | --------------- |
| `notificaciones_correo` | Registra cada notificación por correo, su destinatario, tipo, asunto, estado y fecha de envío. |
| `usuarios` | Referencia externa para identificar al usuario destinatario mediante `usuario_id`. |

No se modelan plantillas, preferencias, colas, reintentos, pagos ni contenidos dentro de este microservicio.


## Tabla CDU07 - Gestionar notificaciones por correo

| Campo | Detalle |
| ----- | ------- |
| **Nombre** | Gestionar notificaciones por correo |
| **Codigo** | CDU07 |
| **Actores** | Sistema |
| **Descripcion** | El sistema coordina el proceso de creación, validación y envío de correos electrónicos automáticos generados por eventos de negocio de Quetxal TV. |
| **Precondiciones** | Un microservicio interno genera un evento que requiere notificación por correo.<br>El Notification Service se encuentra disponible para recibir solicitudes internas. |
| **PostCondiciones** | La notificación es procesada y queda registrada con estado enviado o fallido. |
| **Flujo principal** | 1. Un microservicio interno solicita gestionar una notificación por correo.<br>2. Se ejecuta **CDU07.2 Validar datos de correo**.<br>3. Se ejecuta **CDU07.1 Generar correo electrónico**.<br>4. Se ejecuta **CDU07.3 Solicitar envío de notificación**.<br>5. El sistema registra el resultado del proceso. |
| **Flujo alterno** | **A1 - Datos inválidos**: El sistema rechaza la solicitud y registra el error de validación.<br>**A2 - Tipo de notificación no soportado**: El sistema rechaza el evento porque no pertenece al alcance del módulo.<br>**A3 - Error de envío**: El sistema registra el fallo y retorna una respuesta controlada al microservicio solicitante. |
| **Reglas de negocio** | RN01: Solo se procesan notificaciones originadas por eventos internos válidos.<br>RN02: Los tipos de notificación del módulo son confirmación de registro, recibo de compra y alerta de nueva publicación.<br>RN03: Cada intento debe registrar destinatario, tipo de notificación, asunto, estado y fecha de envío cuando aplique. |
| **Reglas de calidad** | RC01: El módulo debe mantenerse desacoplado de autenticación, suscripciones y catálogo.<br>RC02: Un fallo de correo no debe provocar la caída del flujo de negocio que solicitó la notificación.<br>RC03: La configuración sensible del proveedor de correo debe administrarse mediante variables de entorno. |

---

## Tabla CDU07.1 - Generar correo electrónico

| Campo | Detalle |
| ----- | ------- |
| **Nombre** | Generar correo electrónico |
| **Codigo** | CDU07.1 |
| **Actores** | Sistema |
| **Descripcion** | El sistema construye el contenido del correo electrónico según el tipo de notificación y los datos recibidos desde el microservicio solicitante. |
| **Precondiciones** | Existe una solicitud de notificación validada.<br>El tipo de notificación corresponde a confirmación de registro, recibo de compra o alerta de nueva publicación. |
| **PostCondiciones** | El asunto y cuerpo del correo quedan preparados para su envío. |
| **Flujo principal** | 1. El sistema identifica el tipo de notificación solicitado.<br>2. El sistema selecciona el contenido base correspondiente.<br>3. El sistema incorpora los datos del destinatario y del evento de negocio.<br>4. El sistema genera asunto y cuerpo del correo.<br>5. El correo queda listo para solicitar su envío. |
| **Flujo alterno** | **A1 - Tipo no soportado**: El sistema no genera el correo y retorna error controlado.<br>**A2 - Datos insuficientes**: El sistema no puede completar el contenido y marca la solicitud como inválida. |
| **Reglas de negocio** | RN01: Cada correo debe corresponder a un tipo de notificación permitido.<br>RN02: El contenido del correo debe generarse con datos del evento recibido, sin consultar directamente bases de datos de otros microservicios.<br>RN03: No se deben exponer datos sensibles en el asunto o cuerpo del mensaje. |
| **Reglas de calidad** | RC01: La generación del correo debe estar separada del mecanismo de envío.<br>RC02: El contenido debe poder mantenerse sin afectar los contratos gRPC del servicio. |

---

## Tabla CDU07.2 - Validar datos de correo

| Campo | Detalle |
| ----- | ------- |
| **Nombre** | Validar datos de correo |
| **Codigo** | CDU07.2 |
| **Actores** | Sistema |
| **Descripcion** | El sistema verifica que la solicitud de notificación contenga los datos mínimos necesarios para generar y enviar un correo electrónico. |
| **Precondiciones** | Un microservicio interno envió una solicitud de notificación al Notification Service. |
| **PostCondiciones** | La solicitud queda aprobada para generación de correo o rechazada con un error de validación. |
| **Flujo principal** | 1. El sistema recibe los datos de la solicitud.<br>2. El sistema valida que exista correo destino.<br>3. El sistema valida el tipo de notificación.<br>4. El sistema valida los datos mínimos requeridos por el tipo de correo.<br>5. El sistema permite continuar con la generación del correo. |
| **Flujo alterno** | **A1 - Correo destino inválido**: El sistema rechaza la solicitud.<br>**A2 - Tipo de notificación faltante**: El sistema rechaza la solicitud porque no puede determinar qué correo generar.<br>**A3 - Datos obligatorios incompletos**: El sistema retorna error al microservicio solicitante. |
| **Reglas de negocio** | RN01: Toda notificación debe tener correo destino válido.<br>RN02: Cada tipo de notificación define sus datos mínimos obligatorios.<br>RN03: Las solicitudes inválidas no deben llegar al proceso de envío. |
| **Reglas de calidad** | RC01: La validación debe producir errores controlados y trazables.<br>RC02: El módulo debe evitar envíos con datos incompletos o destinatarios inválidos. |

---

## Tabla CDU07.3 - Solicitar envío de notificación

| Campo | Detalle |
| ----- | ------- |
| **Nombre** | Solicitar envío de notificación |
| **Codigo** | CDU07.3 |
| **Actores** | Sistema |
| **Descripcion** | El sistema ejecuta el envío del correo generado y registra el resultado del intento de notificación. |
| **Precondiciones** | El correo fue validado y generado correctamente. |
| **PostCondiciones** | El intento de envío queda registrado con estado enviado o fallido. |
| **Flujo principal** | 1. El sistema recibe el correo generado.<br>2. El sistema solicita el envío al mecanismo o proveedor configurado.<br>3. El proveedor confirma la recepción de la solicitud.<br>4. El sistema registra la notificación como enviada.<br>5. El sistema retorna una respuesta exitosa al microservicio solicitante. |
| **Flujo alterno** | **A1 - Proveedor no disponible**: El sistema registra el intento como fallido.<br>**A2 - Timeout de envío**: El sistema retorna error controlado sin bloquear indefinidamente al microservicio solicitante.<br>**A3 - Respuesta rechazada por proveedor**: El sistema registra el motivo de fallo cuando esté disponible. |
| **Reglas de negocio** | RN01: Todo intento de envío debe dejar trazabilidad de estado.<br>RN02: Un fallo de envío no debe duplicar transacciones ni revertir operaciones de otros microservicios.<br>RN03: El envío solo se solicita para correos previamente validados y generados. |
| **Reglas de calidad** | RC01: El envío debe tener manejo de errores y tiempos de espera.<br>RC02: El resultado debe ser observable para auditoría o diagnóstico del módulo. |

---

## Tabla CDU07.4 - Enviar confirmación de registro

| Campo | Detalle |
| ----- | ------- |
| **Nombre** | Enviar confirmación de registro |
| **Codigo** | CDU07.4 |
| **Actores** | Sistema |
| **Descripcion** | El sistema envía un correo de confirmación cuando una cuenta de usuario se registra exitosamente en la plataforma. |
| **Precondiciones** | El Auth Service completó el registro de una cuenta.<br>La solicitud incluye identificador de usuario, correo y nombre del destinatario. |
| **PostCondiciones** | El usuario recibe el correo de confirmación o el intento queda registrado con estado de error. |
| **Flujo principal** | 1. El Auth Service registra una cuenta de usuario.<br>2. El Auth Service solicita al Notification Service el envío de confirmación de registro por gRPC.<br>3. Se ejecuta **CDU07.2 Validar datos de correo**.<br>4. Se ejecuta **CDU07.1 Generar correo electrónico**.<br>5. Se ejecuta **CDU07.3 Solicitar envío de notificación**. |
| **Flujo alterno** | **A1 - Correo inválido**: El Notification Service rechaza el envío y retorna un error controlado.<br>**A2 - Servicio de notificaciones no disponible**: El Auth Service continúa el flujo de registro y registra una advertencia del fallo de notificación.<br>**A3 - Error del proveedor de correo**: El intento queda registrado como fallido. |
| **Reglas de negocio** | RN01: La confirmación de registro solo se genera después de un registro exitoso.<br>RN02: El correo debe enviarse al destinatario asociado a la cuenta registrada.<br>RN03: Este caso se relaciona con el requisito funcional RF-02 del core. |
| **Reglas de calidad** | RC01: La solicitud debe realizarse mediante gRPC usando contratos Protocol Buffers.<br>RC02: El fallo del correo no debe revertir automáticamente la creación de la cuenta.<br>RC03: El servicio solicitante debe manejar el error sin exponer detalles internos al usuario final. |

---

## Tabla CDU07.5 - Enviar recibo de compra

| Campo | Detalle |
| ----- | ------- |
| **Nombre** | Enviar recibo de compra |
| **Codigo** | CDU07.5 |
| **Actores** | Sistema |
| **Descripcion** | El sistema envía por correo electrónico el recibo generado después de una compra o contratación de suscripción. |
| **Precondiciones** | El Subscription Service registró una compra o contratación de plan.<br>Existe un recibo generado con los datos básicos de la transacción. |
| **PostCondiciones** | El cliente recibe el recibo de compra o el intento queda registrado con estado de error. |
| **Flujo principal** | 1. El Subscription Service confirma la compra o contratación de suscripción.<br>2. El Subscription Service genera el recibo correspondiente.<br>3. El Subscription Service solicita al Notification Service el envío del recibo por correo.<br>4. Se ejecuta **CDU07.2 Validar datos de correo**.<br>5. Se ejecuta **CDU07.1 Generar correo electrónico**.<br>6. Se ejecuta **CDU07.3 Solicitar envío de notificación**. |
| **Flujo alterno** | **A1 - Recibo incompleto**: El Notification Service rechaza la solicitud por falta de datos obligatorios.<br>**A2 - Correo destino no disponible**: El sistema registra el fallo y retorna una respuesta controlada al servicio solicitante.<br>**A3 - Error de envío**: El intento queda registrado como fallido sin cancelar la compra ya procesada. |
| **Reglas de negocio** | RN01: Solo se envían recibos para compras o contrataciones registradas exitosamente.<br>RN02: El recibo enviado debe corresponder al usuario y transacción indicados por el Subscription Service.<br>RN03: Este caso se relaciona con los requisitos funcionales RF-16 y RF-17 del core. |
| **Reglas de calidad** | RC01: El envío de recibo debe estar desacoplado del procesamiento principal de la compra.<br>RC02: El módulo debe permitir registrar trazabilidad del estado del correo.<br>RC03: El fallo de notificación no debe duplicar ni invalidar la transacción de suscripción. |

---

## Tabla CDU07.6 - Enviar alerta de nueva publicación

| Campo | Detalle |
| ----- | ------- |
| **Nombre** | Enviar alerta de nueva publicación |
| **Codigo** | CDU07.6 |
| **Actores** | Sistema |
| **Descripcion** | El sistema envía alertas por correo cuando se publica nuevo contenido en el catálogo de Quetxal TV. |
| **Precondiciones** | El Catalog Service registra o publica nuevo contenido disponible.<br>Existen destinatarios elegibles para recibir alertas de nuevas publicaciones. |
| **PostCondiciones** | Los destinatarios reciben la alerta de nueva publicación o los intentos quedan registrados con su estado correspondiente. |
| **Flujo principal** | 1. El Catalog Service registra una nueva publicación de contenido.<br>2. El Catalog Service solicita al Notification Service el envío de alertas por correo.<br>3. Se ejecuta **CDU07.2 Validar datos de correo**.<br>4. Se ejecuta **CDU07.1 Generar correo electrónico**.<br>5. Se ejecuta **CDU07.3 Solicitar envío de notificación**.<br>6. El Notification Service registra el resultado de los envíos. |
| **Flujo alterno** | **A1 - Sin destinatarios elegibles**: El sistema finaliza sin enviar correos y registra que no existen destinatarios.<br>**A2 - Datos de publicación incompletos**: El sistema rechaza la solicitud hasta recibir título o información mínima del contenido.<br>**A3 - Fallo parcial de envío**: Algunos correos se envían correctamente y otros quedan registrados como fallidos. |
| **Reglas de negocio** | RN01: Solo se envían alertas para contenido marcado como publicado o disponible.<br>RN02: La alerta debe incluir información básica del contenido publicado.<br>RN03: Este caso se relaciona con el requisito funcional RF-35 del core. |
| **Reglas de calidad** | RC01: El envío de alertas debe ejecutarse sin bloquear la disponibilidad del catálogo.<br>RC02: El módulo debe manejar fallos parciales sin detener todos los envíos.<br>RC03: La comunicación entre catálogo y notificaciones debe realizarse como integración interna entre microservicios. |
