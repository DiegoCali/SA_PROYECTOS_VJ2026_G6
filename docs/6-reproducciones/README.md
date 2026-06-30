# Documentación de Servicio de Reproducciones

## Diagrama de Actividades

![actividades](./actividades.svg)

## Diagrama de Secuencias

![secuencias](./secuencias.svg)

## Diagrama de Entidades y Relaciones

## Casos de Uso

![casos de uso](./casos-de-uso.svg)

## Descripción de Casos de Uso

### CDU 6.1: Reproducir Contenido
| Campo | Detalle |
| ----- | ------- |
| **Nombre** | Reproducir Contenido |
| **Codigo** | CDU 6.1 |
| **Actores** | Usuario |
| **Descripcion** | El usuario inicia la visualización de un contenido. Antes de transmitir video, el sistema valida clasificación de edad y control parental del perfil activo; luego reanuda desde el último punto guardado o desde el inicio. |
| **Precondiciones** | El usuario ha seleccionado un contenido válido dentro del catálogo para reproducir y mantiene un perfil activo en la sesión. |
| **PostCondiciones** | Si el acceso parental es válido, el reproductor inicia la transmisión del video y comienza el ciclo de guardado de progreso. Si falla, la reproducción queda bloqueada. |
| **Flujo principal** | 1. El usuario presiona "Reproducir Contenido".<br>2. El Reproductor envía la solicitud al API Gateway para iniciar el contenido.<br>3. El API Gateway consulta al Servicio Catálogo la metadata y `clasificacion_edad` del contenido.<br>4. El API Gateway solicita al Servicio Auth validar control parental para el perfil activo.<br>5. Si el contenido es apto o el PIN parental ingresado es correcto, se ejecuta **CDU 6.3 Consultar Progreso** para saber de dónde partir.<br>6. El Reproductor recibe el punto de reproducción y la metadata.<br>7. El Reproductor inicia la reproducción del video mostrando la información al usuario.<br>8. El usuario finaliza la reproducción (o sale del contenido). |
| **Flujo alterno** | **A1 - Fallo en catálogo**: El servicio de catálogo no responde con la metadata; se notifica al usuario un error de disponibilidad.<br>**A2 - PIN requerido**: El perfil tiene PIN parental y el contenido no es apto; el reproductor solicita PIN antes de reproducir.<br>**A3 - PIN incorrecto o ausente**: El API Gateway bloquea la reproducción y no inicia stream.<br>**A4 - Cierre abrupto**: El usuario cierra el reproductor antes de terminar de cargar el punto de reproducción. |
| **Reglas de negocio** | RN01: Si no hay historial previo del contenido para el perfil, la reproducción comienza en el segundo 0 (Principio del contenido).<br>RN02: Si existe un historial, el reproductor debe construir la reproducción para reanudar desde el tiempo exacto guardado.<br>RN03: Contenido con `clasificacion_edad` restringida para el perfil requiere validación parental antes de reproducir.<br>RN04: La decisión parental se resuelve antes de guardar o consultar progreso de reproducción. |
| **Reglas de calidad** | RC01: La obtención del punto de reproducción a través del API Gateway y Servicio Historial debe ser asíncrona pero inmediata para no demorar la carga del video usando protocolos eficientes (gRPC).<br>RC02: La validación parental debe centralizarse por API Gateway y servicios internos, sin exponer hash de PIN al cliente. |

### CDU 6.1.1: Validar Control Parental

| Campo | Detalle |
| ----- | ------- |
| **Nombre** | Validar Control Parental |
| **Codigo** | CDU 6.1.1 |
| **Actores** | Sistema, API Gateway, Servicio Catálogo, Servicio Auth |
| **Descripcion** | Subflujo incluido por **CDU 6.1 Reproducir Contenido** para decidir si el perfil activo puede reproducir contenido según `clasificacion_edad` y PIN parental. |
| **Precondiciones** | Existe sesión válida, perfil activo y contenido con clasificación documentada por catálogo. |
| **PostCondiciones** | El API Gateway recibe decisión de acceso permitido o bloqueado antes de iniciar reproducción. |
| **Flujo principal** | 1. El Reproductor solicita reproducir contenido.<br>2. El API Gateway consulta clasificación en Servicio Catálogo.<br>3. El API Gateway envía perfil, contenido, clasificación y PIN opcional al Servicio Auth.<br>4. Auth valida sesión y pertenencia del perfil.<br>5. Auth compara PIN si el contenido lo requiere.<br>6. Se retorna resultado de acceso al API Gateway. |
| **Flujo alterno** | **A1 - Contenido apto**: El sistema permite reproducción sin pedir PIN.<br>**A2 - Perfil sin PIN parental**: Se aplica política de acceso configurada para perfil y clasificación.<br>**A3 - PIN incorrecto**: El sistema bloquea reproducción. |
| **Reglas de negocio** | RN01: El control parental se evalúa por perfil activo.<br>RN02: El PIN nunca viaja ni se guarda como texto plano fuera de la solicitud de validación. |
| **Reglas de calidad** | RC01: La comparación del PIN ocurre en backend contra hash almacenado. |

### CDU 6.2: Mostrar Historial
| Campo | Detalle |
| ----- | ------- |
| **Nombre** | Mostrar Historial |
| **Codigo** | CDU 6.2 |
| **Actores** | Usuario |
| **Descripcion** | El sistema consulta las reproducciones que tiene el usuario y la metadata del servicio Catálogo para mostrar un listado de series o películas ya comenzadas ("Seguir Viendo") junto con una barra de progreso. |
| **Precondiciones** | El usuario ha iniciado sesión y tiene al menos un contenido con progreso guardado en su historial. |
| **PostCondiciones** | El sistema muestra la lista "Seguir Viendo" con las últimas reproducciones y su progreso actualizado. |
| **Flujo principal** | 1. El usuario accede a la vista principal o sección correspondiente.<br>2. El sistema consulta las últimas reproducciones del usuario al Servicio de Historial de Reproducción vía gRPC.<br>3. Se invoca **CDU 6.3 Consultar Progreso** para traer el punto de reproducción y obtener la metadata del Catálogo (imágenes, título, etc.).<br>4. El sistema calcula el progreso total del contenido.<br>5. Se muestra en pantalla la lista "Seguir Viendo" con la barra de progreso de cada contenido. |
| **Flujo alterno** | **A1 - Sin historial**: Si el usuario no tiene reproducciones empezadas, no se muestra la sección "Seguir Viendo". |
| **Reglas de negocio** | RN01: La lista tiene un límite estricto de las últimas 5 reproducciones.<br>RN02: Las reproducciones que ya finalizaron (100% de progreso) no deben aparecer en esta lista. |
| **Reglas de calidad** | RC01: La carga de la lista debe ser rápida apoyándose en la comunicación gRPC entre el servicio de Historial y Catálogo. |

### CDU 6.3: Consultar Progreso
| Campo | Detalle |
| ----- | ------- |
| **Nombre** | Consultar Progreso |
| **Codigo** | CDU 6.3 |
| **Actores** | Sistema (Invocado por el Reproductor mediante el CDU 6.1 o CDU 6.2) |
| **Descripcion** | Sub-flujo que se encarga de verificar si un perfil de usuario tiene progreso de reproducción guardado para un contenido específico y obtiene la metadata correspondiente comunicándose con el Catálogo. |
| **Precondiciones** | El sistema solicita información de un contenido mediante el ID del contenido y el perfil del usuario. |
| **PostCondiciones** | El Servicio de Historial de Reproducción devuelve un objeto `Punto` con la metadata de Catálogo y la marca de tiempo de inicio. |
| **Flujo principal** | 1. El cliente (Reproductor o vista) envía `consultarHistorial(Contenido)` al API Gateway.<br>2. El API Gateway redirige la petición gRPC al Servicio de Historial de Reproducción.<br>3. El servicio verifica si existe historial de reproducción para ese usuario y contenido.<br>4. El servicio invoca `consultarMetadata(Contenido)` al Servicio Catálogo mediante gRPC.<br>5. El Catálogo retorna la metadata solicitada.<br>6. El Servicio de Historial construye un objeto `puntoReproduccion` combinando la metadata y el tiempo guardado (o tiempo 0 si no existe).<br>7. Se retorna el `puntoReproduccion` al cliente. |
| **Flujo alterno** | **A1 - No existe historial**: Si la validación de la BD de historial falla por ausencia de datos, el tiempo se setea por defecto en "Primera Reproducción" (00:00). |
| **Reglas de negocio** | RN01: El servicio de Catálogo y el Servicio de Historial son microservicios independientes y su única vía de comunicación es gRPC. |
| **Reglas de calidad** | RC01: Alta disponibilidad; si el servicio de historial falla temporalmente, no debe bloquear la reproducción desde el inicio. |

### CDU 6.4: Guardar Progreso
| Campo | Detalle |
| ----- | ------- |
| **Nombre** | Guardar Progreso |
| **Codigo** | CDU 6.4 |
| **Actores** | Reproductor (Sistema) |
| **Descripcion** | Mientras el contenido se reproduce, el Reproductor actualiza periódicamente el tiempo de visualización en el perfil del usuario para futuras consultas. |
| **Precondiciones** | El contenido se encuentra actualmente en estado de reproducción por parte de un usuario. |
| **PostCondiciones** | El tiempo exacto de visualización queda persistido en el Servicio de Historial de Reproducción. |
| **Flujo principal** | 1. Mientras la reproducción está activa, el Reproductor envía el evento `solicitarGuardarPunto(Punto)` al API Gateway.<br>2. El API Gateway invoca `guardarPunto(Punto)` en el Servicio de Historial de Reproducción vía gRPC.<br>3. El Servicio actualiza el historial de reproducción en la BD para ese perfil y contenido.<br>4. El Servicio retorna un código de éxito (Response 200).<br>5. Este ciclo se repite hasta que el video finalice o el usuario cierre el reproductor (`retornar finReproduccion`). |
| **Flujo alterno** | **A1 - Falla de red intermitente**: Si no se obtiene el 200 en la solicitud, el Reproductor reintentará almacenar el progreso en su próximo ciclo sin interrumpir la reproducción. |
| **Reglas de negocio** | RN01: El guardado se realiza de forma silenciosa e imperceptible para el usuario.<br>RN02: Al terminar el contenido al 100%, el progreso se debe limpiar o marcar como completado. |
| **Reglas de calidad** | RC01: La comunicación implica que las invocaciones gRPC no deben bloquear el hilo principal de renderizado de video en el cliente. |

## Control parental en reproducción

La reproducción no agrega tablas al Servicio de Historial. El control parental usa metadata del Servicio Catálogo (`clasificacion_edad`) y datos del perfil en Servicio Auth (`pin_parental_hash`). Por eso el ER de historial no cambia.

Flujo esperado antes de iniciar video:

1. Reproductor solicita reproducción al API Gateway.
2. API Gateway consulta clasificación en Catalog Service.
3. API Gateway valida acceso parental con Auth Service.
4. Si el acceso es permitido, continúa consulta de progreso y stream.
5. Si el acceso es bloqueado, el reproductor muestra solicitud de PIN o error controlado.
