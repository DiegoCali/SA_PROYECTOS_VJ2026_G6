# Documentación del Core

Esta carpeta contiene la documentación principal del core de **Quetxal TV**, una plataforma de streaming de video bajo demanda diseñada con una arquitectura de microservicios escalable, tolerante a fallos, desacoplada y preparada para operar en múltiples países.

## Estructura de la carpeta

Esta carpeta contiene los siguientes diagramas correspondientes al core, tanto en formato crudo `.drawio` como exportado `.svg`:

- **Diagrama de Casos de Uso de Negocio del Core de Alto Nivel**
  - Archivo crudo: `CDU_AltoNivel.drawio`
  - Archivo exportado: `CDU_AltoNivel.svg`
- **Diagrama de Casos de Uso de Negocio del Core y su primera descomposición**
  - Archivo crudo: `CDU_PrimeraDescomposición.drawio`
  - Archivo exportado: `CDU_PrimeraDescomposición.svg`

## Diagramas de Casos de Uso

### Diagrama de Casos de Uso de Alto Nivel

Este diagrama presenta la visión general del core de Quetxal TV y la interacción de los actores principales con la plataforma.

![Diagrama de Casos de Uso de Alto Nivel](./CDU_AltoNivel.svg)

### Diagrama de Casos de Uso de Primera Descomposición

Este diagrama detalla la primera descomposición del core en los módulos de autenticación y multiperfil, planes y suscripciones, catálogo, calificaciones, consulta de divisas, reproducción e historial reciente y notificaciones por correo.

![Diagrama de Casos de Uso de Primera Descomposición](./CDU_PrimeraDescomposición.svg)

## Requisitos Funcionales (RF) y No Funcionales (RNF)

A continuación, se documentan los Requisitos Funcionales (RF) y Requisitos No Funcionales (RNF) de Quetxal TV, tomando como base el alcance, requisitos y restricciones definidos en el enunciado del Proyecto Fase 1.

## Requisitos Funcionales (RF)

| ID | Nombre | Descripción | Prioridad |
|---|---|---|---|
| RF-01 | Registro de usuario | El sistema debe permitir que un visitante registre una cuenta mediante sus credenciales de acceso. | Alta |
| RF-02 | Confirmación de registro | El sistema debe enviar un correo electrónico de confirmación después del registro exitoso de una cuenta. | Alta |
| RF-03 | Inicio de sesión | El sistema debe permitir que un usuario inicie sesión de forma segura con sus credenciales registradas. | Alta |
| RF-04 | Cierre de sesión | El sistema debe permitir que un usuario cierre su sesión activa. | Alta |
| RF-05 | Actualización de credenciales | El sistema debe permitir que el usuario actualice sus credenciales de acceso desde la administración de su cuenta. | Alta |
| RF-06 | Creación de perfiles | El sistema debe permitir crear hasta cinco perfiles dentro de una misma cuenta. | Alta |
| RF-07 | Administración de perfiles | El sistema debe permitir consultar, modificar y eliminar los perfiles asociados a una cuenta. | Alta |
| RF-08 | Selección de perfil | El sistema debe permitir seleccionar el perfil que utilizará la plataforma durante una sesión. | Alta |
| RF-09 | Aislamiento por perfil | El sistema debe mantener de forma independiente las preferencias, calificaciones e historial de reproducción de cada perfil. | Alta |
| RF-10 | Consulta de planes | El sistema debe mostrar los planes de suscripción disponibles, como Básico, Estándar y Premium. | Alta |
| RF-11 | Consulta de detalle de plan | El sistema debe permitir revisar las características técnicas, beneficios y precio de cada plan de suscripción. | Alta |
| RF-12 | Selección de plan | El sistema debe permitir que el usuario seleccione y contrate un plan de suscripción. | Alta |
| RF-13 | Consulta de suscripción | El sistema debe mostrar al usuario el estado y detalle de su suscripción actual. | Alta |
| RF-14 | Modificación de suscripción | El sistema debe permitir cambiar el plan de suscripción actual de la cuenta. | Alta |
| RF-15 | Cancelación de suscripción | El sistema debe permitir cancelar la suscripción actual desde el panel de administración de la cuenta. | Alta |
| RF-16 | Generación de recibo | El sistema debe generar un recibo cuando se registre una compra o contratación de suscripción. | Alta |
| RF-17 | Envío de recibo | El sistema debe enviar por correo electrónico el recibo generado por una compra o suscripción. | Alta |
| RF-18 | Consulta del catálogo | El sistema debe permitir que visitantes y usuarios consulten el catálogo de contenido multimedia disponible. | Alta |
| RF-19 | Búsqueda de contenido | El sistema debe permitir buscar películas y series por título. | Alta |
| RF-20 | Filtrado de contenido | El sistema debe permitir filtrar el contenido multimedia por categorías y géneros. | Alta |
| RF-21 | Consulta de detalle de contenido | El sistema debe mostrar la ficha técnica de una película o serie seleccionada. | Alta |
| RF-22 | Consulta de reparto | El sistema debe mostrar la lista de actores y reparto que participan en cada contenido. | Media |
| RF-23 | Calificación por estrellas | El sistema debe permitir que un usuario califique contenido mediante un sistema de estrellas. | Media |
| RF-24 | Recomendación de contenido | El sistema debe permitir que un usuario indique si recomienda o no un contenido mediante pulgar arriba o abajo. | Media |
| RF-25 | Actualización de calificación | El sistema debe permitir que un usuario modifique una calificación o recomendación realizada previamente. | Media |
| RF-26 | Cálculo de recomendación global | El sistema debe calcular dinámicamente el porcentaje global de recomendación a partir de las calificaciones de la comunidad. | Alta |
| RF-27 | Visualización de recomendación global | El sistema debe mostrar en el catálogo el porcentaje global de recomendación de cada contenido. | Media |
| RF-28 | Consulta de divisas | El sistema debe consultar el tipo de cambio correspondiente a la moneda local del usuario. | Alta |
| RF-29 | Conversión de precios | El sistema debe convertir y mostrar el costo de los planes de suscripción en la moneda local del usuario. | Alta |
| RF-30 | Reproducción de contenido | El sistema debe permitir reproducir el contenido multimedia disponible para el perfil autorizado. | Alta |
| RF-31 | Registro del progreso | El sistema debe registrar el progreso de visualización de cada contenido para el perfil activo. | Alta |
| RF-32 | Registro de progreso de series | El sistema debe almacenar la temporada, capítulo y minuto exacto donde el perfil detuvo una serie. | Alta |
| RF-33 | Consulta del historial reciente | El sistema debe mostrar al perfil su historial de reproducción reciente. | Alta |
| RF-34 | Reanudación de contenido | El sistema debe permitir reanudar inmediatamente una película o serie desde el último punto registrado. | Alta |
| RF-35 | Alerta de nuevas publicaciones | El sistema debe enviar automáticamente correos electrónicos para alertar sobre nuevas publicaciones de contenido. | Media |
| RF-36 | Clasificación estricta de contenido | El sistema debe clasificar todo contenido multimedia con `clasificacion_edad` en el dominio `G`, `PG`, `PG-13` o `R`. | Alta |
| RF-37 | PIN parental por perfil | El sistema debe permitir configurar o eliminar un PIN parental restrictivo de 4 dígitos para perfiles específicos. | Alta |
| RF-38 | Validación parental antes de reproducir | El sistema debe bloquear la reproducción de contenido no apto para el perfil hasta recibir PIN parental correcto cuando aplique. | Alta |

## Requisitos No Funcionales (RNF)

Los siguientes criterios convierten las restricciones arquitectónicas y atributos de calidad del enunciado en condiciones verificables para la plataforma.

| ID | Nombre | Descripción | Categoría | Prioridad |
|---|---|---|---|---|
| RNF-01 | Arquitectura de microservicios | Cada dominio de negocio debe implementarse como un microservicio autónomo y desplegable de forma independiente. | Arquitectura | Alta |
| RNF-02 | Base de datos por microservicio | Cada microservicio debe poseer su propia base de datos independiente y ningún servicio debe acceder directamente a la base de datos de otro. | Arquitectura | Alta |
| RNF-03 | Backend políglota | El backend debe utilizar simultáneamente los tres lenguajes obligatorios: TypeScript, Go y Python. | Arquitectura | Alta |
| RNF-04 | Comunicación interna gRPC | El 100% de la comunicación síncrona directa entre microservicios debe realizarse mediante gRPC. | Interoperabilidad | Alta |
| RNF-05 | Contratos Protocol Buffers | Todas las operaciones gRPC deben estar definidas mediante contratos estrictos de Protocol Buffers versionados en el repositorio. | Interoperabilidad | Alta |
| RNF-06 | Punto de entrada único | El 100% de las solicitudes de clientes externos debe ingresar por el API Gateway; ningún microservicio debe exponerse directamente al cliente. | Seguridad | Alta |
| RNF-07 | Propagación segura de identidad | Las comunicaciones protegidas entre servicios deben propagar y validar la identidad mediante JWT. | Seguridad | Alta |
| RNF-08 | Cookies de sesión seguras | Las cookies de sesión deben configurarse con los atributos `HttpOnly`, `Secure` y una política `SameSite` apropiada. | Seguridad | Alta |
| RNF-09 | Delegación de autorización | La plataforma debe soportar OAuth cuando se requiera delegación de autorización con proveedores externos. | Seguridad | Media |
| RNF-10 | Límite de perfiles | Una cuenta no debe permitir la creación de más de cinco perfiles. | Regla de negocio | Alta |
| RNF-11 | Aislamiento de perfiles | Las preferencias y el historial de un perfil no deben ser visibles ni modificables desde otro perfil de la misma cuenta. | Privacidad | Alta |
| RNF-12 | Rendimiento del catálogo | Las consultas de catálogo, búsqueda y detalle deben responder en un máximo de 3 segundos para al menos el 95% de las solicitudes bajo carga normal. | Rendimiento | Alta |
| RNF-13 | Rendimiento de autenticación | El registro, inicio de sesión y validación de sesión deben responder en un máximo de 2 segundos para al menos el 95% de las solicitudes bajo carga normal. | Rendimiento | Alta |
| RNF-14 | Persistencia del progreso | El progreso de reproducción debe almacenarse con una precisión mínima de un minuto y estar disponible para reanudación en un máximo de 5 segundos. | Confiabilidad | Alta |
| RNF-15 | Caché de tipos de cambio | FX-Service debe utilizar Redis para almacenar temporalmente los tipos de cambio y evitar consultas repetitivas a APIs externas durante el TTL configurado. | Rendimiento | Alta |
| RNF-16 | Vigencia de caché FX | Los tipos de cambio almacenados en Redis deben tener un TTL configurable y no mayor a 24 horas. | Confiabilidad | Alta |
| RNF-17 | Disponibilidad ante fallo de FX | Si la API externa de divisas no está disponible, FX-Service debe utilizar el último tipo de cambio vigente almacenado en caché y responder sin interrumpir la consulta de planes. | Tolerancia a fallos | Alta |
| RNF-18 | Programación en base de datos | Cada base de datos debe incluir, según su dominio, procedimientos almacenados para transacciones, vistas para consultas, funciones para cálculos y triggers para auditoría. | Persistencia | Alta |
| RNF-19 | Auditoría de credenciales | Todo cambio de credenciales debe generar automáticamente un registro de auditoría mediante un trigger de base de datos. | Seguridad | Alta |
| RNF-20 | Principios SOLID | El código de los microservicios debe aplicar principios SOLID y mantener separación clara de responsabilidades. | Mantenibilidad | Alta |
| RNF-21 | Contenedores por componente | Cada microservicio, base de datos, caché y API Gateway debe contar con su propio `Dockerfile` o configuración de imagen de contenedor. | Portabilidad | Alta |
| RNF-22 | Despliegue automatizado | La topología completa de la plataforma debe poder inicializarse automáticamente mediante Docker Compose. | Portabilidad | Alta |
| RNF-23 | Entornos diferenciados | El repositorio debe incluir `docker-compose.local.yml` para desarrollo y `docker-compose.cloud.yml` para despliegue en la nube. | Configuración | Alta |
| RNF-24 | Configuración para nube | El entorno cloud debe utilizar variables de producción, volúmenes persistentes remotos y políticas de reinicio para los servicios. | Disponibilidad | Alta |
| RNF-25 | Protección de secretos | El 100% de las contraseñas, URLs privadas, IPs y demás datos sensibles debe administrarse mediante variables de entorno y archivos `.env` excluidos del repositorio. | Seguridad | Alta |
| RNF-26 | Gobierno de código | Todo cambio destinado a `main` o `develop` debe integrarse mediante Pull Request revisado y aprobado; no se permiten commits directos. | Mantenibilidad | Alta |
| RNF-27 | Portabilidad | La plataforma debe ejecutarse en los entornos local y cloud definidos sin requerir cambios en el código fuente. | Portabilidad | Alta |
| RNF-28 | Escalabilidad horizontal | Los microservicios sin estado deben permitir la ejecución de múltiples réplicas sin afectar la consistencia de sesiones o datos. | Escalabilidad | Alta |
| RNF-29 | Tolerancia a fallos | El fallo de un microservicio no debe provocar la caída total de la plataforma y debe producir una respuesta de error controlada desde el API Gateway. | Confiabilidad | Alta |
| RNF-30 | Restricción de herramientas de datos | La gestión de las bases de datos no debe utilizar Supabase ni Prisma. | Restricción tecnológica | Alta |
| RNF-31 | Protección de PIN parental | El PIN parental debe almacenarse únicamente como hash en backend y nunca debe exponerse en respuestas, logs funcionales ni diagramas de contrato cliente. | Seguridad | Alta |
| RNF-32 | Validación parental centralizada | La validación de control parental debe pasar por API Gateway y comunicación interna gRPC entre Catalog Service y Auth Service, sin acceso directo entre clientes y microservicios. | Seguridad | Alta |

## Control parental en core

Control parental cruza tres dominios:

- **Perfil**: almacena `pin_parental_hash` opcional por perfil. PIN real nunca visible.
- **Contenido**: expone `clasificacion_edad` con dominio estricto `G | PG | PG-13 | R`.
- **Reproducción**: consulta clasificación y valida acceso parental antes de iniciar video.

La regla no agrega microservicio ni base de datos nueva. API Gateway coordina la validación usando Catalog Service para clasificación y Auth Service para sesión, pertenencia de perfil y comparación de PIN.
