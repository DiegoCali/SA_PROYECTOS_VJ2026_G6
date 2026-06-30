# Documentación de Watch Party

Este módulo expande el caso de uso **CDU10 - Gestionar Sala de Visualización Compartida** de Quetxal TV. Permite que usuarios con plan Premium creen salas de co-visualización en tiempo real donde otros usuarios autenticados pueden unirse y ver el mismo contenido sincronizado.

## Estructura de la carpeta

En esta carpeta se incluyen los diagramas del modulo. Cada diagrama conserva su archivo editable crudo (`.drawio`) y su version exportada en vector (`.svg`):

- **Documentacion complementaria**
  - Aplicacion de SOLID: [SOLID.md](./SOLID.md)

- **Diagrama de Casos de Uso**
  - Archivo editable: [casos-de-uso.drawio](./casos-de-uso.drawio)
  - Archivo exportado: [casos-de-uso.svg](./casos-de-uso.svg)
- **Diagrama de Actividades**
  - Archivo editable: [actividades_cdu10.drawio](./actividades_cdu10.drawio)
  - Archivo exportado: [actividades_cdu10.svg](./actividades_cdu10.svg)
- **Diagrama de Secuencias**
  - Archivo editable: [secuencias_cdu10.drawio](./secuencias_cdu10.drawio)
  - Archivo exportado: [secuencias_cdu10.svg](./secuencias_cdu10.svg)

---

## Diagramas

### Diagrama de Casos de Uso
![Casos de Uso CDU10](./casos-de-uso.svg)

### Diagrama de Actividades
![Diagrama de Actividades](./actividades_cdu10.svg)

### Diagrama de Secuencias
![Diagrama de Secuencias](./secuencias_cdu10.svg)

---

## Alcance del CDU expandido

El caso de uso cubre el ciclo completo de una sala de Watch Party: creación exclusiva para usuarios Premium, unión de participantes mediante código compartido, control sincronizado de la reproducción por parte del anfitrión, recepción de eventos en tiempo real por todos los participantes, y la finalización o abandono voluntario de la sala.

Las salas tienen una vigencia máxima configurable. La validación del plan de suscripción se realiza al momento de crear una sala para garantizar que solo usuarios Premium pueden ser anfitriones.

### Actores

| Actor | Rol |
| --- | --- |
| Usuario Premium | Usuario autenticado con plan Premium activo. Único actor que puede crear salas (anfitrión). Controla la reproducción y puede terminar la sala. |
| Usuario Autenticado | Usuario autenticado con cualquier plan. Puede unirse a una sala existente mediante código, recibir eventos en tiempo real y abandonar la sala. |

## Descripción de Casos de Uso

### CDU10: Gestionar Sala de Visualización Compartida

| Campo | Detalle |
| ----- | ------- |
| **Nombre** | Gestionar Sala de Visualización Compartida |
| **Codigo** | CDU10 |
| **Actores** | Usuario Premium, Usuario Autenticado |
| **Descripcion** | Caso de uso raíz que agrupa la creación, unión, control de reproducción, suscripción a eventos y cierre de una sala de Watch Party sincronizada en tiempo real. |
| **Precondiciones** | El usuario ha iniciado sesión y cuenta con un perfil activo. Los servicios de la plataforma están disponibles. |
| **PostCondiciones** | La sala queda activa para los participantes (si fue creada), los participantes reciben eventos de sincronización y la sala se cierra cuando el anfitrión la termina o la abandona. |
| **Flujo principal** | 1. Un usuario Premium crea una sala y obtiene un código único para compartir.<br>2. Otros usuarios autenticados se unen a la sala ingresando ese código.<br>3. El anfitrión controla la reproducción; el sistema sincroniza el estado a todos los participantes en tiempo real.<br>4. Los participantes reciben eventos de sincronización, entradas y salidas de la sala.<br>5. El anfitrión finaliza la sala o los participantes la abandonan voluntariamente. |
| **Flujo alterno** | **A1 - Plan no Premium**: Si el usuario que intenta crear la sala no tiene plan Premium, el sistema rechaza la operación con un mensaje de acceso denegado.<br>**A2 - Sala inexistente**: Si un usuario intenta unirse o interactuar con una sala con código inválido o expirado, el sistema retorna un error controlado. |
| **Reglas de negocio** | RN01: Solo usuarios Premium pueden crear salas y actuar como anfitriones.<br>RN02: Solo el anfitrión puede actualizar el estado de reproducción o finalizar la sala.<br>RN03: Si el anfitrión abandona la sala, ésta se cierra automáticamente para todos los participantes. |
| **Reglas de calidad** | RC01: Las salas deben expirar automáticamente tras un período de inactividad para evitar sesiones huérfanas.<br>RC02: Los eventos de sincronización deben distribuirse en tiempo real sin bloquear las operaciones principales de la sala. |

---

### CDU10.1: Crear Sala

| Campo | Detalle |
| ----- | ------- |
| **Nombre** | Crear Sala |
| **Codigo** | CDU10.1 |
| **Actores** | Usuario Premium |
| **Descripcion** | El usuario Premium solicita crear una sala de Watch Party para un contenido específico del catálogo. El sistema valida el plan de suscripción, genera un código de sala único y registra la sesión con estado inicial de reproducción detenida. |
| **Precondiciones** | El usuario está autenticado y ha seleccionado un contenido del catálogo para compartir. |
| **PostCondiciones** | La sala queda activa en el sistema con un período de vigencia de 6 horas por defecto. El anfitrión recibe el código de sala para compartir con otros usuarios. |
| **Flujo principal** | 1. El usuario Premium solicita crear una sala indicando el contenido que desea compartir.<br>2. El sistema ejecuta **CDU10.7 Validar Plan Premium** para verificar la suscripción.<br>3. El sistema ejecuta **CDU10.8 Generar Código Único** para obtener el código de sala.<br>4. El sistema registra la sala con reproducción en estado inicial detenido.<br>5. El sistema retorna el código o link de sala al anfitrión. |
| **Flujo alterno** | **A1 - Contenido no especificado**: El sistema rechaza la solicitud indicando que se debe seleccionar un contenido.<br>**A2 - Plan no Premium**: El sistema informa al usuario que esta función está disponible únicamente para usuarios con plan Premium.<br>**A3 - Código no disponible**: El sistema reintenta la generación del código hasta obtener uno que no esté en uso. |
| **Reglas de negocio** | RN01: La validación del plan Premium es obligatoria antes de registrar la sala.<br>RN02: El código de sala se genera sin incluir caracteres visualmente ambiguos para facilitar su transcripción manual.<br>RN03: La sala tiene una vigencia configurable con un valor por defecto de 6 horas. |
| **Reglas de calidad** | RC01: La validación del plan debe completarse de forma rápida para no degradar la experiencia de creación.<br>RC02: Los errores de creación deben presentarse de forma comprensible para el usuario, sin exponer detalles internos del sistema. |

---

### CDU10.2: Unirse a Sala

| Campo | Detalle |
| ----- | ------- |
| **Nombre** | Unirse a Sala |
| **Codigo** | CDU10.2 |
| **Actores** | Usuario Autenticado |
| **Descripcion** | El usuario autenticado ingresa el código de una sala existente. El sistema verifica que la sala esté activa y retorna el contenido y el estado actual de reproducción para sincronizar el reproductor del participante. |
| **Precondiciones** | El usuario está autenticado. El anfitrión le compartió un código de sala activa. |
| **PostCondiciones** | El usuario conoce el contenido y el punto exacto de reproducción de la sala para iniciar sincronizado. El resto de participantes reciben una notificación de que un nuevo miembro se unió. |
| **Flujo principal** | 1. El usuario ingresa el código de sala recibido del anfitrión.<br>2. El sistema verifica que la sala existe y está activa.<br>3. El sistema notifica a los demás participantes que un nuevo miembro se unió.<br>4. El sistema retorna al usuario el contenido y el estado actual de reproducción de la sala. |
| **Flujo alterno** | **A1 - Código vacío o inválido**: El sistema solicita al usuario que ingrese un código de sala válido.<br>**A2 - Sala inexistente o expirada**: El sistema informa que la sala no existe o ya finalizó. |
| **Reglas de negocio** | RN01: El sistema acepta el código en mayúsculas o minúsculas y lo normaliza internamente.<br>RN02: No se requiere plan Premium para unirse a una sala; cualquier usuario autenticado puede participar. |
| **Reglas de calidad** | RC01: La verificación de la sala debe ser inmediata para no retrasar el inicio de la reproducción sincronizada.<br>RC02: El estado de reproducción retornado debe incluir referencia de tiempo del servidor para que el cliente pueda compensar la latencia de red. |

---

### CDU10.3: Controlar Reproducción

| Campo | Detalle |
| ----- | ------- |
| **Nombre** | Controlar Reproducción |
| **Codigo** | CDU10.3 |
| **Actores** | Usuario Premium (Anfitrión) |
| **Descripcion** | El anfitrión actualiza el estado de reproducción de la sala (reproducir, pausar o cambiar el punto de reproducción). El sistema guarda el nuevo estado y lo difunde a todos los participantes suscritos. |
| **Precondiciones** | La sala está activa. El usuario que envía la solicitud es el anfitrión de la sala. |
| **PostCondiciones** | El estado de reproducción de la sala queda actualizado. Todos los participantes reciben una notificación de sincronización con el nuevo estado. |
| **Flujo principal** | 1. El anfitrión envía una acción de reproducción (reproducir, pausar o buscar un punto).<br>2. El sistema verifica que la sala existe y que el solicitante es el anfitrión.<br>3. El sistema actualiza el estado de reproducción de la sala con marca de tiempo del servidor.<br>4. El sistema ejecuta **CDU10.9 Publicar Evento de Sala** para notificar a todos los participantes.<br>5. El sistema confirma la operación al anfitrión. |
| **Flujo alterno** | **A1 - Sala inexistente**: El sistema informa que la sala no está disponible.<br>**A2 - Usuario no es anfitrión**: El sistema rechaza la solicitud indicando que solo el anfitrión puede controlar la reproducción. |
| **Reglas de negocio** | RN01: Únicamente el anfitrión original puede enviar cambios de reproducción; los participantes solo reciben el estado sincronizado.<br>RN02: El estado de reproducción se actualiza con la hora del servidor para permitir compensación de latencia en los clientes. |
| **Reglas de calidad** | RC01: La notificación a los participantes debe realizarse antes de confirmar la operación al anfitrión para garantizar consistencia percibida.<br>RC02: La sincronización de reproducción debe completarse en un tiempo que garantice una experiencia de co-visualización fluida. |

---

### CDU10.4: Terminar Sala

| Campo | Detalle |
| ----- | ------- |
| **Nombre** | Terminar Sala |
| **Codigo** | CDU10.4 |
| **Actores** | Usuario Premium (Anfitrión) |
| **Descripcion** | El anfitrión finaliza explícitamente la sala. El sistema cierra la sesión y notifica a todos los participantes que la Watch Party ha concluido. |
| **Precondiciones** | La sala está activa. El usuario solicitante es el anfitrión de la sala. |
| **PostCondiciones** | La sala queda cerrada e inaccesible para nuevas uniones. Todos los participantes reciben una notificación de cierre de sala por decisión del anfitrión. |
| **Flujo principal** | 1. El anfitrión solicita terminar la sala.<br>2. El sistema verifica que el solicitante es el anfitrión de la sala activa.<br>3. El sistema cierra la sala.<br>4. El sistema ejecuta **CDU10.9 Publicar Evento de Sala** notificando el cierre por decisión del anfitrión.<br>5. El sistema confirma la operación al anfitrión. |
| **Flujo alterno** | **A1 - Sala ya cerrada**: El sistema confirma la operación de forma idempotente; si la sala ya no existe, el objetivo se considera cumplido.<br>**A2 - Usuario no es anfitrión**: El sistema rechaza la solicitud indicando que solo el anfitrión puede terminar la sala. |
| **Reglas de negocio** | RN01: La terminación explícita cierra la sala de forma inmediata, independientemente del tiempo de vigencia restante.<br>RN02: La operación es idempotente: si la sala ya no existe, se retorna éxito sin error. |
| **Reglas de calidad** | RC01: La notificación de cierre debe enviarse a los participantes antes de confirmar la operación al anfitrión.<br>RC02: El sistema debe manejar correctamente el cierre de salas cuya vigencia ya haya expirado. |

---

### CDU10.5: Abandonar Sala

| Campo | Detalle |
| ----- | ------- |
| **Nombre** | Abandonar Sala |
| **Codigo** | CDU10.5 |
| **Actores** | Usuario Autenticado (Anfitrión o Participante) |
| **Descripcion** | Un usuario sale voluntariamente de la sala. Si quien abandona es el anfitrión, la sala se cierra para todos. Si es un participante, la sala continúa activa y el resto recibe la notificación de su salida. |
| **Precondiciones** | El usuario está autenticado. La sala existe o existió previamente. |
| **PostCondiciones** | Si el anfitrión abandona: la sala se cierra y todos los participantes son notificados. Si un participante abandona: la sala sigue activa y los demás reciben la notificación de salida. |
| **Flujo principal** | 1. El usuario solicita abandonar la sala.<br>2. El sistema verifica si la sala existe.<br>3a. **Si el usuario es anfitrión**: el sistema cierra la sala y ejecuta **CDU10.9 Publicar Evento de Sala** notificando que el anfitrión abandonó.<br>3b. **Si el usuario es participante**: el sistema ejecuta **CDU10.9 Publicar Evento de Sala** notificando la salida sin cerrar la sala.<br>4. El sistema confirma la operación. |
| **Flujo alterno** | **A1 - Sala ya inexistente**: El sistema confirma la operación de forma idempotente; si la sala ya cerró, no hay acciones adicionales. |
| **Reglas de negocio** | RN01: Si el anfitrión abandona la sala, esta se cierra automáticamente para todos los participantes restantes.<br>RN02: La salida de un participante no altera el estado de reproducción ni afecta la disponibilidad de la sala para los demás.<br>RN03: La operación es idempotente para salas inexistentes o ya cerradas. |
| **Reglas de calidad** | RC01: La notificación correspondiente debe enviarse antes de confirmar la operación al usuario que abandona.<br>RC02: El sistema debe distinguir correctamente entre el abandono del anfitrión y el de un participante para aplicar el comportamiento adecuado. |

---

### CDU10.6: Suscribirse a Eventos de Sala

| Campo | Detalle |
| ----- | ------- |
| **Nombre** | Suscribirse a Eventos de Sala |
| **Codigo** | CDU10.6 |
| **Actores** | Usuario Autenticado |
| **Descripcion** | El usuario establece una conexión de streaming para recibir en tiempo real todos los eventos de la sala: sincronización de reproducción, entradas y salidas de miembros, y cierre de sala. |
| **Precondiciones** | El usuario está autenticado. |
| **PostCondiciones** | El usuario recibe un flujo continuo de eventos mientras la sala esté activa y la conexión permanezca abierta. La conexión finaliza cuando el usuario decide desconectarse o cuando recibe un evento de cierre de sala. |
| **Flujo principal** | 1. El usuario inicia la suscripción a los eventos de la sala.<br>2. El sistema registra al usuario como suscriptor del canal de eventos.<br>3. El cliente recibe eventos en tiempo real: sincronización de reproducción, entrada o salida de miembros, y cierre de sala.<br>4. El cliente cierra la conexión cuando recibe un evento de cierre o cuando decide desconectarse. |
| **Flujo alterno** | **A1 - Desconexión del cliente**: La suscripción finaliza de forma natural sin generar error en el servidor.<br>**A2 - Reconexión tras corte**: El cliente puede reestablecer la suscripción; recibirá solo los eventos posteriores a su reconexión. |
| **Reglas de negocio** | RN01: Los eventos no se persisten; un suscriptor que se conecta tarde no recibirá eventos anteriores a su suscripción.<br>RN02: El cliente es responsable de filtrar los eventos por código de sala. |
| **Reglas de calidad** | RC01: La conexión de streaming debe mantenerse activa sin interrupciones durante la sesión de Watch Party.<br>RC02: La distribución de eventos debe realizarse con la menor latencia posible para garantizar sincronización percibida entre participantes. |

---

## Subcasos incluidos

| Código | Nombre | Invocado por |
| --- | --- | --- |
| CDU10.7 | Validar Plan Premium | CDU10.1 |
| CDU10.8 | Generar Código Único | CDU10.1 |
| CDU10.9 | Publicar Evento de Sala | CDU10.2, CDU10.3, CDU10.4, CDU10.5 |

### CDU10.7: Validar Plan Premium

| Campo | Detalle |
| --- | --- |
| Propósito | Verificar que el usuario que intenta crear una sala tiene un plan de suscripción Premium activo. |
| Actores | Sistema |
| Precondiciones | El servicio de suscripciones está disponible. Se dispone del identificador del usuario. |
| Postcondiciones | Se determina si el usuario tiene plan Premium activo o no. |
| Flujo principal | 1. El sistema consulta el servicio de suscripciones con el identificador del usuario.<br>2. El servicio de suscripciones verifica el plan activo.<br>3. Se retorna si el usuario es Premium o no. |
| Flujos alternos | Si el servicio de suscripciones no está disponible, se deniega el acceso por defecto (principio de menor privilegio). |
| Reglas de negocio | La validación se realiza en cada solicitud de creación de sala; el resultado no se cachea. |

### CDU10.8: Generar Código Único

| Campo | Detalle |
| --- | --- |
| Propósito | Generar un código de sala de 6 caracteres que no esté en uso por otra sala activa. |
| Actores | Sistema |
| Precondiciones | El sistema puede consultar las salas activas para verificar disponibilidad del código. |
| Postcondiciones | Se retorna un código de 6 caracteres único entre las salas activas. |
| Flujo principal | 1. El sistema genera un código aleatorio de 6 caracteres excluyendo los que son visualmente ambiguos.<br>2. El sistema verifica que el código no esté en uso por otra sala activa.<br>3. Si no está en uso, lo retorna. Si está en uso, reintenta la generación. |
| Flujos alternos | Tras varios intentos con colisiones consecutivas (situación muy improbable): el sistema extiende el código para garantizar unicidad. |
| Reglas de negocio | El código excluye caracteres que pueden confundirse visualmente (por ejemplo, la letra O con el número 0, la letra I con el número 1) para facilitar su transcripción manual. |

### CDU10.9: Publicar Evento de Sala

| Campo | Detalle |
| --- | --- |
| Propósito | Distribuir un evento de sala a todos los participantes suscritos en tiempo real. |
| Actores | Sistema |
| Precondiciones | El bus de eventos del servicio está activo y disponible. |
| Postcondiciones | El evento es recibido por todos los participantes que tienen una suscripción activa al momento del envío. |
| Flujo principal | 1. El componente solicitante genera un evento con tipo, código de sala y datos relevantes.<br>2. El sistema publica el evento en el bus de eventos interno.<br>3. Todos los suscriptores activos reciben el evento de forma asíncrona. |
| Flujos alternos | Si no hay suscriptores activos al momento del evento, este se descarta silenciosamente. |
| Reglas de negocio | Los tipos de evento válidos son: sincronización de reproducción, entrada de miembro, salida de miembro y cierre de sala. Los eventos de cierre incluyen la razón del cierre. |
