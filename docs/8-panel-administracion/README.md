# Documentacion de Caso de Uso Extendido

Esta carpeta corresponde al caso de uso extendido **CDU08 - Panel de Administracion y Catalogo Dinamico**.

## Estructura de la carpeta

En esta carpeta se incluyen los diagramas del modulo. Cada diagrama conserva su archivo editable crudo (`.drawio`) y su version exportada en vector (`.svg`):

- **Diagrama de Casos de Uso**
- **Diagrama de Actividades**
- **Diagrama de Secuencias**
- **Diagrama Entidad-Relacion**

## Diagramas del modulo

### Diagramas disponibles

- **Casos de Uso**
  - Archivo editable: [CDU08_panel_administracion.drawio](./CDU08_panel_administracion.drawio)
  - Archivo exportado: [CDU08_panel_administracion.svg](./CDU08_panel_administracion.svg)
- **Diagrama de Actividades**
  - Archivo editable: [actividades_panel_administracion.drawio](./actividades_panel_administracion.drawio)
  - Archivo exportado: [actividades_panel_administracion.svg](./actividades_panel_administracion.svg)
- **Diagrama de Secuencias**
  - Archivo editable: [secuencias_panel_administracion.drawio](./secuencias_panel_administracion.drawio)
  - Archivo exportado: [secuencias_panel_administracion.svg](./secuencias_panel_administracion.svg)
- **Diagrama Entidad-Relacion**
  - Archivo editable: [entidad-relacion_panel_administracion.drawio](./entidad-relacion_panel_administracion.drawio)
  - Archivo exportado: [entidad-relacion_panel_administracion.svg](./entidad-relacion_panel_administracion.svg)

## CDU08 - Panel de Administracion y Catalogo Dinamico

El modulo permite que usuarios con rol `ADMIN` gestionen contenido del catalogo desde las rutas `/admin/*` del cliente React. El flujo pasa por `api-gateway`, valida la sesion con `auth-service`, ejecuta operaciones administrativas contra `catalog-service`, almacena archivos multimedia mediante `StorageService` y registra auditoria editorial en PostgreSQL.

### Diagrama de Casos de Uso

![](./CDU08_panel_administracion.svg)

### Diagrama de Actividades

![](./actividades_panel_administracion.svg)

### Diagrama de Secuencias

![](./secuencias_panel_administracion.svg)

### Diagrama Entidad-Relacion

![](./entidad-relacion_panel_administracion.svg)

El ER del panel usa la tabla `contenido` existente del catalogo. El campo `clasificacion_edad` se mantiene como `VARCHAR(10)` con dominio estricto `G | PG | PG-13 | R`; no requiere tabla nueva. Crear y editar contenido deben rechazar cualquier valor fuera de ese dominio porque esa clasificación alimenta control parental en reproducción.

## Rutas y componentes relacionados

| Componente | Responsabilidad |
| ---------- | --------------- |
| Cliente React | Presenta el panel administrativo, formularios de contenido, estrenos y reportes. |
| `api-gateway` | Expone las rutas `/api/admin/*`, valida rol administrador y orquesta llamadas a catalogo, autenticacion y almacenamiento. |
| `AdminAuthService` | Extrae token Bearer o cookie `qtv_session`, valida sesion y exige rol `ADMIN`. |
| `StorageService` | Sube archivos `poster`, `backdrop` y `video` hacia el proveedor configurado y retorna la URL publica. |
| `catalog-service` | Persiste contenido, temporadas, episodios, generos, estados de publicacion, clasificacion de edad y auditoria. |
| PostgreSQL Catalogo | Ejecuta triggers de auditoria sobre `contenido` y tablas relacionadas del catalogo. |

| Ruta | Metodo | Caso de uso |
| ---- | ------ | ----------- |
| Acceso a `/admin/*` | Cliente | CDU08.1 Validar sesion y rol ADMIN |
| `/api/admin/content` | `GET` | CDU08.2 Gestionar contenido |
| `/api/admin/content` | `POST` | CDU08.2.1 Agregar contenido |
| `/api/admin/content/:id` | `PUT` | CDU08.2.2 Editar metadatos |
| `/api/admin/content/:id` | `DELETE` | CDU08.2.3 Eliminar titulo |
| `/api/admin/upload` | `POST` | CDU08.2.4 Subir archivos multimedia |
| `/api/admin/content/:id/schedule` | `POST` | CDU08.3.1 Programar estreno |
| `/api/admin/content/publish-scheduled` | `POST` | CDU08.3.2 Publicar contenido programado |
| `/api/admin/audit` | `GET` | CDU08.4 Consultar auditoria |
| Exportacion CSV desde panel | Cliente | CDU08.4.1 Exportar CSV |
| Exportacion PDF desde panel | Cliente | CDU08.4.2 Exportar PDF |

## Tabla CDU08 - Gestionar panel de administracion

| Campo | Detalle |
| ----- | ------- |
| **Nombre** | Gestionar panel de administracion |
| **Codigo** | CDU08 |
| **Actores** | Administrador, Sistema |
| **Descripcion** | El administrador accede a una interfaz protegida para gestionar catalogo, archivos multimedia, estrenos programados, auditoria y reportes. |
| **Precondiciones** | El usuario cuenta con sesion valida y rol `ADMIN`.<br>El `api-gateway`, `auth-service`, `catalog-service` y almacenamiento multimedia se encuentran disponibles. |
| **PostCondiciones** | Los cambios administrativos quedan persistidos en catalogo y registrados en auditoria cuando corresponde. |
| **Flujo principal** | 1. El administrador ingresa al panel administrativo.<br>2. El sistema valida la sesion y confirma el rol `ADMIN`.<br>3. El administrador selecciona una operacion de contenido, estreno, auditoria o reporte.<br>4. El `api-gateway` ejecuta el caso de uso correspondiente contra los servicios internos.<br>5. El sistema actualiza el catalogo, genera auditoria y muestra el resultado en el panel. |
| **Flujo alterno** | **A1 - Sesion invalida**: El sistema retorna `401` y bloquea el acceso.<br>**A2 - Rol no autorizado**: El sistema retorna `403` porque se requiere rol administrador.<br>**A3 - Error en servicio interno**: El sistema retorna una respuesta controlada sin exponer detalles sensibles. |
| **Reglas de negocio** | RN01: Solo usuarios con rol `ADMIN` pueden ejecutar rutas `/api/admin/*`.<br>RN02: Las acciones editoriales sobre `contenido` deben quedar registradas en `auditoria_contenido`.<br>RN03: El estado de publicacion solo puede ser `borrador`, `programado`, `publicado` o `eliminado`. |
| **Reglas de calidad** | RC01: El modulo debe separar autenticacion, almacenamiento y persistencia de catalogo.<br>RC02: Las operaciones administrativas deben ser trazables mediante usuario responsable y timestamp.<br>RC03: Los errores deben manejarse con respuestas controladas para el panel. |

---

## Tabla CDU08.1 - Validar sesion y rol ADMIN

| Campo | Detalle |
| ----- | ------- |
| **Nombre** | Validar sesion y rol ADMIN |
| **Codigo** | CDU08.1 |
| **Actores** | Administrador, `AdminAuthService`, `auth-service` |
| **Descripcion** | El sistema valida que la solicitud administrativa provenga de una sesion autentica y que el usuario tenga rol `ADMIN`. |
| **Precondiciones** | El usuario intenta acceder al panel o ejecutar una ruta `/api/admin/*`.<br>La solicitud incluye token Bearer o cookie `qtv_session`. |
| **PostCondiciones** | La operacion continua con el identificador del administrador o se bloquea con error de autorizacion. |
| **Flujo principal** | 1. El administrador abre una pantalla protegida o ejecuta una accion administrativa.<br>2. El `api-gateway` recibe la solicitud con credenciales.<br>3. `AdminAuthService` extrae el token desde header o cookie.<br>4. El servicio valida la sesion contra `auth-service`.<br>5. El sistema confirma que el usuario posee rol `ADMIN`.<br>6. El `api-gateway` propaga `admin_user_id` hacia las operaciones de catalogo que requieren auditoria. |
| **Flujo alterno** | **A1 - Token ausente**: El sistema retorna `401`.<br>**A2 - Token invalido o expirado**: El sistema bloquea la operacion administrativa.<br>**A3 - Usuario sin rol administrador**: El sistema retorna `403`. |
| **Reglas de negocio** | RN01: Todas las rutas `/api/admin/*` requieren validacion previa.<br>RN02: El rol `ADMIN` es obligatorio para crear, editar, eliminar, programar, publicar, consultar auditoria y subir archivos.<br>RN03: El identificador del administrador debe enviarse al catalogo cuando la accion pueda generar auditoria. |
| **Reglas de calidad** | RC01: La validacion debe centralizarse en `AdminAuthService` para evitar duplicacion.<br>RC02: Los errores de autenticacion no deben exponer detalles internos.<br>RC03: La validacion debe funcionar con token Bearer y cookie de sesion. |

---

## Tabla CDU08.2 - Gestionar contenido

| Campo | Detalle |
| ----- | ------- |
| **Nombre** | Gestionar contenido |
| **Codigo** | CDU08.2 |
| **Actores** | Administrador |
| **Descripcion** | El administrador consulta y mantiene peliculas o series del catalogo, incluyendo metadatos, generos, URLs multimedia y eliminacion logica. |
| **Precondiciones** | El administrador cuenta con rol `ADMIN`.<br>El `catalog-service` se encuentra disponible. |
| **PostCondiciones** | El catalogo refleja las altas, cambios o bajas logicas realizadas desde el panel. |
| **Flujo principal** | 1. El administrador ingresa a peliculas o series desde el panel.<br>2. El panel consulta `GET /api/admin/content` para listar registros administrativos.<br>3. El administrador selecciona agregar, editar, eliminar o subir multimedia.<br>4. El `api-gateway` valida permisos y ejecuta el subcaso correspondiente.<br>5. El panel actualiza la vista con el resultado devuelto por catalogo. |
| **Flujo alterno** | **A1 - Sin contenido**: El panel muestra una lista vacia.<br>**A2 - Error de catalogo**: El sistema presenta un error controlado.<br>**A3 - Filtro sin coincidencias**: El panel conserva la operacion sin modificar datos. |
| **Reglas de negocio** | RN01: La gestion de contenido agrupa altas, actualizaciones, eliminaciones y subida de multimedia.<br>RN02: La consulta administrativa puede filtrar por `estado_publicacion`.<br>RN03: El contenido eliminado no debe tratarse como contenido activo. |
| **Reglas de calidad** | RC01: La lista administrativa debe paginarse mediante `page` y `limit`.<br>RC02: Las acciones de escritura deben propagar `admin_user_id`.<br>RC03: El panel debe reflejar los cambios sin requerir acceso directo a la base de datos. |

---

## Tabla CDU08.2.1 - Agregar contenido

| Campo | Detalle |
| ----- | ------- |
| **Nombre** | Agregar contenido |
| **Codigo** | CDU08.2.1 |
| **Actores** | Administrador |
| **Descripcion** | El administrador registra una pelicula o serie con metadatos editoriales, generos y URLs multimedia iniciales. |
| **Precondiciones** | El administrador esta autenticado con rol `ADMIN`.<br>Los generos seleccionados existen en el catalogo. |
| **PostCondiciones** | El nuevo titulo queda registrado en `contenido` y relacionado con sus generos. |
| **Flujo principal** | 1. El administrador abre el formulario de nuevo contenido.<br>2. Ingresa titulo, sinopsis, tipo, anio, duracion, clasificacion, poster, backdrop, video y generos.<br>3. El panel envia `POST /api/admin/content`.<br>4. El `api-gateway` agrega `admin_user_id` desde la sesion validada.<br>5. El `catalog-service` inserta el contenido y sus relaciones de genero.<br>6. El trigger registra la accion `CREATE` en `auditoria_contenido`. |
| **Flujo alterno** | **A1 - Datos incompletos**: El sistema rechaza la solicitud o retorna error de creacion.<br>**A2 - Genero no existente**: El contenido se crea solo con las relaciones validas por base de datos.<br>**A3 - Clasificacion invalida**: El sistema rechaza valores distintos de `G`, `PG`, `PG-13` o `R`.<br>**A4 - Fallo de catalogo**: La transaccion se revierte y se retorna error controlado. |
| **Reglas de negocio** | RN01: `tipo_contenido` debe ser `pelicula` o `serie`.<br>RN02: `clasificacion_edad` es obligatoria y su dominio permitido es `G | PG | PG-13 | R`.<br>RN03: Si se envia `fecha_estreno_disponible`, el contenido queda `programado`; de lo contrario queda `publicado`.<br>RN04: El administrador responsable se propaga mediante `admin_user_id`. |
| **Reglas de calidad** | RC01: La creacion debe ejecutarse dentro de una transaccion.<br>RC02: La respuesta debe devolver el contenido normalizado con fechas serializadas.<br>RC03: La auditoria no debe depender de acciones manuales del frontend. |

---

## Tabla CDU08.2.2 - Editar metadatos

| Campo | Detalle |
| ----- | ------- |
| **Nombre** | Editar metadatos |
| **Codigo** | CDU08.2.2 |
| **Actores** | Administrador |
| **Descripcion** | El administrador actualiza datos editoriales, generos, URLs multimedia o estado de publicacion de un contenido existente. |
| **Precondiciones** | El contenido existe y no esta eliminado.<br>El administrador cuenta con rol `ADMIN`. |
| **PostCondiciones** | El contenido queda actualizado y el cambio queda auditado. |
| **Flujo principal** | 1. El administrador selecciona un titulo existente.<br>2. Modifica los campos necesarios desde el panel.<br>3. El panel envia `PUT /api/admin/content/:id`.<br>4. El `api-gateway` valida rol y propaga `admin_user_id`.<br>5. El `catalog-service` actualiza campos modificados y reemplaza generos cuando se envian.<br>6. El trigger registra accion `UPDATE`, `SCHEDULE`, `PUBLISH` o `DELETE` segun la transicion. |
| **Flujo alterno** | **A1 - Contenido no encontrado**: El sistema retorna error de contenido inexistente o eliminado.<br>**A2 - Sin campos modificables**: La operacion conserva el registro y retorna el estado actual.<br>**A3 - Clasificacion invalida**: El sistema rechaza cambios de `clasificacion_edad` fuera de `G`, `PG`, `PG-13` o `R`.<br>**A4 - Error de base de datos**: La transaccion se revierte. |
| **Reglas de negocio** | RN01: No se edita contenido con `eliminado_en` definido.<br>RN02: Las relaciones de genero se reemplazan solo cuando el campo `generos` viene en la solicitud.<br>RN03: Si se modifica `clasificacion_edad`, el nuevo valor debe pertenecer al dominio `G | PG | PG-13 | R`.<br>RN04: Las transiciones de publicacion se auditan con estado anterior y nuevo. |
| **Reglas de calidad** | RC01: La actualizacion debe ser parcial para no sobrescribir campos no enviados.<br>RC02: El sistema debe preservar trazabilidad del usuario administrador.<br>RC03: Las fechas deben retornarse en formato serializable para el cliente. |

---

## Tabla CDU08.2.3 - Eliminar titulo

| Campo | Detalle |
| ----- | ------- |
| **Nombre** | Eliminar titulo |
| **Codigo** | CDU08.2.3 |
| **Actores** | Administrador |
| **Descripcion** | El administrador retira un titulo del catalogo mediante eliminacion logica. |
| **Precondiciones** | El contenido existe, no esta eliminado y el usuario tiene rol `ADMIN`. |
| **PostCondiciones** | El contenido queda con `estado_publicacion = eliminado`, `eliminado_en` definido y deja de mostrarse como contenido activo. |
| **Flujo principal** | 1. El administrador solicita eliminar un titulo.<br>2. El panel confirma la accion.<br>3. El panel envia `DELETE /api/admin/content/:id`.<br>4. El `api-gateway` valida rol y envia el identificador del administrador.<br>5. El `catalog-service` marca el contenido como eliminado.<br>6. El trigger registra accion `DELETE` en auditoria. |
| **Flujo alterno** | **A1 - Contenido inexistente**: El sistema indica que no fue encontrado o ya estaba eliminado.<br>**A2 - Cancelacion del administrador**: El panel no ejecuta la solicitud.<br>**A3 - Error transaccional**: La eliminacion se revierte. |
| **Reglas de negocio** | RN01: La eliminacion es logica, no fisica, para conservar historial y relaciones.<br>RN02: El contenido eliminado no debe exponerse en cartelera normal.<br>RN03: La auditoria debe conservar el estado anterior y nuevo. |
| **Reglas de calidad** | RC01: La accion debe requerir confirmacion visual en el panel.<br>RC02: La operacion debe ser idempotente ante titulos ya eliminados.<br>RC03: La respuesta debe evitar informacion sensible de base de datos. |

---

## Tabla CDU08.2.4 - Subir archivos multimedia

| Campo | Detalle |
| ----- | ------- |
| **Nombre** | Subir archivos multimedia |
| **Codigo** | CDU08.2.4 |
| **Actores** | Administrador |
| **Descripcion** | El administrador sube archivos de poster, backdrop o video para usarlos como URLs multimedia del contenido. |
| **Precondiciones** | El administrador esta autenticado.<br>El proveedor de almacenamiento esta configurado.<br>El archivo respeta el limite `STORAGE_MAX_UPLOAD_BYTES`. |
| **PostCondiciones** | El archivo queda almacenado y el sistema retorna una URL para asociarla al contenido. |
| **Flujo principal** | 1. El administrador selecciona archivo y tipo multimedia.<br>2. El panel envia `POST /api/admin/upload` con `FormData` y campo `kind`.<br>3. El `api-gateway` valida rol administrador.<br>4. `StorageService` sube el archivo al almacenamiento configurado.<br>5. El sistema retorna `{ success: true, url }`.<br>6. El panel usa la URL en creacion o edicion de contenido. |
| **Flujo alterno** | **A1 - Archivo ausente**: El sistema retorna `400`.<br>**A2 - Tipo invalido**: El sistema rechaza valores distintos de `poster`, `backdrop` o `video`.<br>**A3 - Fallo de almacenamiento**: El sistema retorna error controlado y no actualiza contenido. |
| **Reglas de negocio** | RN01: Solo se permiten tipos multimedia declarados en `MediaKind`.<br>RN02: La subida de archivo no crea contenido por si misma.<br>RN03: La URL resultante debe asociarse luego mediante creacion o edicion de contenido. |
| **Reglas de calidad** | RC01: La carga debe usar almacenamiento en memoria con limite de tamano.<br>RC02: El modulo debe abstraer el proveedor de almacenamiento detras de `StorageService`.<br>RC03: Los errores de subida deben ser comprensibles para el panel. |

---

## Tabla CDU08.3 - Gestionar estrenos

| Campo | Detalle |
| ----- | ------- |
| **Nombre** | Gestionar estrenos |
| **Codigo** | CDU08.3 |
| **Actores** | Administrador, Sistema |
| **Descripcion** | El administrador y el sistema controlan la programacion y publicacion de titulos con fecha de estreno disponible. |
| **Precondiciones** | Existen contenidos no eliminados en el catalogo.<br>El administrador posee rol `ADMIN` para ejecutar acciones manuales. |
| **PostCondiciones** | Los contenidos programados o publicados reflejan su estado actualizado en el catalogo. |
| **Flujo principal** | 1. El administrador abre la vista de estrenos.<br>2. El panel lista contenido con estado de publicacion relevante.<br>3. El administrador programa una fecha o publica contenido elegible.<br>4. El `api-gateway` valida permisos y llama al subcaso correspondiente.<br>5. El catalogo actualiza estado, fechas y auditoria. |
| **Flujo alterno** | **A1 - Sin estrenos programados**: El panel muestra estado vacio.<br>**A2 - Contenido no elegible**: El sistema no cambia el estado del registro.<br>**A3 - Error de catalogo**: El panel muestra error controlado. |
| **Reglas de negocio** | RN01: La gestion de estrenos agrupa programacion y publicacion de contenido.<br>RN02: Solo contenido no eliminado puede cambiar de estado de estreno.<br>RN03: La publicacion depende de `fecha_estreno_disponible`. |
| **Reglas de calidad** | RC01: El proceso debe permitir ejecucion manual y automatica de publicacion.<br>RC02: Las transiciones deben quedar auditadas.<br>RC03: El panel debe distinguir contenido programado, publicado y pasado. |

---

## Tabla CDU08.3.1 - Programar estreno

| Campo | Detalle |
| ----- | ------- |
| **Nombre** | Programar estreno |
| **Codigo** | CDU08.3.1 |
| **Actores** | Administrador |
| **Descripcion** | El administrador define una fecha de disponibilidad futura para un titulo del catalogo. |
| **Precondiciones** | El contenido existe y no esta eliminado.<br>La fecha de estreno se recibe en `fecha_estreno_disponible`. |
| **PostCondiciones** | El contenido queda con `estado_publicacion = programado` y fecha de estreno registrada. |
| **Flujo principal** | 1. El administrador selecciona un contenido.<br>2. Define la fecha de estreno disponible.<br>3. El panel envia `POST /api/admin/content/:id/schedule`.<br>4. El `api-gateway` valida rol y propaga `admin_user_id`.<br>5. El `catalog-service` actualiza estado y fecha.<br>6. El trigger registra accion `SCHEDULE`. |
| **Flujo alterno** | **A1 - Contenido eliminado**: El sistema rechaza la programacion.<br>**A2 - Fecha invalida**: La base de datos o servicio retorna error controlado.<br>**A3 - Error transaccional**: El cambio se revierte. |
| **Reglas de negocio** | RN01: Programar un estreno cambia el estado a `programado`.<br>RN02: Solo contenido no eliminado puede programarse.<br>RN03: La fecha programada se usa luego para publicacion automatica o manual. |
| **Reglas de calidad** | RC01: La operacion debe registrar administrador responsable.<br>RC02: El panel debe poder filtrar contenido por estado de publicacion.<br>RC03: El estado resultante debe quedar disponible para auditoria y reportes. |

---

## Tabla CDU08.3.2 - Publicar contenido programado

| Campo | Detalle |
| ----- | ------- |
| **Nombre** | Publicar contenido programado |
| **Codigo** | CDU08.3.2 |
| **Actores** | Administrador, Sistema |
| **Descripcion** | El sistema publica contenidos programados cuya fecha de estreno ya vencio, ya sea por accion manual del administrador o por tarea automatica. |
| **Precondiciones** | Existe contenido con `estado_publicacion = programado`, `fecha_estreno_disponible <= NOW()` y sin eliminacion logica. |
| **PostCondiciones** | Los contenidos elegibles quedan `publicado` y registran `publicado_en`. |
| **Flujo principal** | 1. El administrador solicita publicar programados o el cron se ejecuta automaticamente.<br>2. El sistema invoca `publishScheduledContent`.<br>3. El `catalog-service` filtra contenido programado con fecha vencida.<br>4. Actualiza estado a `publicado` y asigna `publicado_en` si no existia.<br>5. El trigger registra accion `PUBLISH`.<br>6. El sistema retorna la cantidad de registros afectados. |
| **Flujo alterno** | **A1 - Sin contenido elegible**: El sistema retorna exito con `affected_count = 0`.<br>**A2 - Publicacion manual de un id no elegible**: No se modifica ningun registro.<br>**A3 - Error interno**: La transaccion se revierte. |
| **Reglas de negocio** | RN01: Solo se publica contenido programado cuya fecha ya vencio.<br>RN02: La tarea automatica del `SchedulerService` se ejecuta cada minuto.<br>RN03: La publicacion manual puede recibir un `id` opcional para un contenido especifico. |
| **Reglas de calidad** | RC01: La publicacion automatica debe ser tolerante a no encontrar registros.<br>RC02: El proceso debe registrar cantidad de contenidos autopublicados.<br>RC03: La operacion debe conservar trazabilidad cuando existe administrador responsable. |

---

## Tabla CDU08.4 - Consultar auditoria

| Campo | Detalle |
| ----- | ------- |
| **Nombre** | Consultar auditoria |
| **Codigo** | CDU08.4 |
| **Actores** | Administrador |
| **Descripcion** | El administrador consulta el log de acciones editoriales registradas sobre el catalogo y puede exportar los resultados. |
| **Precondiciones** | Existen registros en `auditoria_contenido` o la consulta puede retornar una lista vacia.<br>El usuario tiene rol `ADMIN`. |
| **PostCondiciones** | El panel muestra eventos auditados con fecha, accion, titulo relacionado, usuario administrador y cambios relevantes. |
| **Flujo principal** | 1. El administrador abre el modulo de reportes o auditoria.<br>2. Define filtros opcionales por contenido, accion o rango de fechas.<br>3. El panel invoca `GET /api/admin/audit`.<br>4. El `api-gateway` valida rol y consulta `catalog-service`.<br>5. El `catalog-service` lee `auditoria_contenido` con paginacion.<br>6. El `api-gateway` enriquece el nombre del administrador mediante `auth-service` cuando es posible.<br>7. El panel muestra los resultados y habilita exportacion CSV o PDF. |
| **Flujo alterno** | **A1 - Sin resultados**: El panel muestra una lista vacia.<br>**A2 - Usuario no resoluble**: Se muestra el identificador abreviado del administrador.<br>**A3 - Filtros invalidos**: El sistema retorna error controlado o ignora valores no enviados. |
| **Reglas de negocio** | RN01: La consulta acepta filtros `contenido_id`, `accion`, `desde`, `hasta`, `page` y `limit`.<br>RN02: Las acciones auditadas permitidas son `CREATE`, `UPDATE`, `SCHEDULE`, `PUBLISH` y `DELETE`.<br>RN03: La auditoria editorial se limita al dominio de catalogo del panel administrativo. |
| **Reglas de calidad** | RC01: La consulta debe estar paginada.<br>RC02: El panel no debe depender de consultas directas a la base de datos.<br>RC03: La ausencia de datos del usuario no debe romper la respuesta de auditoria. |

---

## Tabla CDU08.4.1 - Exportar CSV

| Campo | Detalle |
| ----- | ------- |
| **Nombre** | Exportar CSV |
| **Codigo** | CDU08.4.1 |
| **Actores** | Administrador |
| **Descripcion** | El administrador descarga un archivo CSV con los registros de auditoria filtrados en el panel. |
| **Precondiciones** | El panel ya consulto registros mediante `GET /api/admin/audit`.<br>El navegador permite generar y descargar archivos locales. |
| **PostCondiciones** | Se descarga un archivo `reporte-auditoria-YYYY-MM-DD.csv` con los datos de auditoria visibles o filtrados. |
| **Flujo principal** | 1. El administrador aplica filtros de auditoria.<br>2. El panel mantiene la lista filtrada de registros.<br>3. El administrador selecciona exportar CSV.<br>4. El frontend construye encabezados y filas a partir de los registros filtrados.<br>5. El navegador descarga el archivo CSV con codificacion compatible. |
| **Flujo alterno** | **A1 - Sin datos**: El panel genera un CSV sin filas de auditoria o mantiene la accion sin cambios.<br>**A2 - Error de consulta previa**: La exportacion se bloquea hasta obtener datos validos.<br>**A3 - Descarga bloqueada**: El panel conserva los datos para reintentar. |
| **Reglas de negocio** | RN01: El CSV se genera con datos de `auditoria_contenido` expuestos por el panel.<br>RN02: El archivo debe respetar filtros activos de busqueda, accion y fechas.<br>RN03: La exportacion no modifica datos del sistema. |
| **Reglas de calidad** | RC01: El CSV debe incluir columnas clave de fecha, accion, contenido, administrador y resumen.<br>RC02: La generacion debe ejecutarse en cliente sin crear transaccion adicional en catalogo.<br>RC03: El archivo debe poder abrirse en hojas de calculo comunes. |

---

## Tabla CDU08.4.2 - Exportar PDF

| Campo | Detalle |
| ----- | ------- |
| **Nombre** | Exportar PDF |
| **Codigo** | CDU08.4.2 |
| **Actores** | Administrador |
| **Descripcion** | El administrador descarga un reporte PDF con resumen visual y detalle de las acciones administrativas filtradas. |
| **Precondiciones** | El panel ya consulto registros mediante `GET /api/admin/audit`.<br>La dependencia `jsPDF` esta disponible en el cliente. |
| **PostCondiciones** | Se descarga un archivo `reporte-auditoria-YYYY-MM-DD.pdf` con el reporte de auditoria. |
| **Flujo principal** | 1. El administrador aplica filtros de auditoria.<br>2. El panel calcula totales y registros exportables.<br>3. El administrador selecciona exportar PDF.<br>4. El frontend crea el documento mediante `jsPDF`.<br>5. El reporte agrega encabezado, metricas, tabla de registros y mensaje cuando no hay datos.<br>6. El navegador descarga el archivo PDF. |
| **Flujo alterno** | **A1 - Sin datos**: El PDF incluye el mensaje "No hay registros para exportar".<br>**A2 - Error de consulta previa**: El panel no exporta hasta recuperar datos validos.<br>**A3 - Descarga bloqueada**: El usuario puede reintentar desde la misma vista. |
| **Reglas de negocio** | RN01: El PDF debe generarse con los registros de auditoria filtrados.<br>RN02: El reporte debe incluir informacion operativa sin alterar el catalogo.<br>RN03: La exportacion PDF es una accion del cliente, no un endpoint backend adicional. |
| **Reglas de calidad** | RC01: El PDF debe ser legible y conservar columnas clave de auditoria.<br>RC02: La generacion debe funcionar aunque la lista filtrada este vacia.<br>RC03: El nombre del archivo debe incluir la fecha de generacion. |

---

## Persistencia y auditoria del modulo

El catalogo usa la tabla `contenido` para peliculas y series, junto con `generos`, `contenido_generos`, `temporadas`, `episodios`, `personas` y `reparto_contenido`. Para el panel administrativo, los campos mas relevantes son:

- `estado_publicacion`: `borrador`, `programado`, `publicado` o `eliminado`
- `fecha_estreno_disponible`
- `publicado_en`
- `eliminado_en`
- `url_poster`, `url_backdrop`, `url_video`

La auditoria principal del CDU08 se registra en `auditoria_contenido`, donde se almacena `tabla_afectada`, `contenido_id`, `usuario_admin_id`, `accion`, `estado_anterior`, `estado_nuevo`, `resumen_cambios` y `creado_en`.

Adicionalmente, `auditoria_transaccional_catalogo` registra cambios `INSERT` y `UPDATE` sobre tablas funcionales del catalogo con estado anterior y nuevo en `JSONB`, cumpliendo la trazabilidad transaccional del modulo.
