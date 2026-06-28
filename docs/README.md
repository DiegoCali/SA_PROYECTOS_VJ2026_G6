# Documentación General - Plataforma Digital Quetxal TV

Este directorio consolida la documentación de análisis, diseño y arquitectura de **Quetxal TV**, una plataforma de streaming de video bajo demanda construida con arquitectura de microservicios. Incluye la vista general del core del sistema, las vistas arquitectónicas, el desarrollo de los casos de uso extendidos, los mockups de interfaz, el modelo de datos y la guía de despliegue.

## Integrantes

| Carné | Nombre |
|---|---|
| 202207639 | DIEGO JOSUE GUEVAR ABAJ |
| 202202481 | JOSUÉ NABÍ HURTARTE PINTO |
| 202302549 | GABRIEL ANDRES MELGAR ARAGÓN |
| 202201128 | DIEGO FELIPE CALI MORALES |
| 201513656 | KIMBERLY JULISSA ESTUPE CHEN |

---

## Índice

- [Documentación General - Plataforma Digital Quetxal TV](#documentación-general---plataforma-digital-quetxal-tv)
  - [Integrantes](#integrantes)
  - [Índice](#índice)
  - [1. Introducción](#1-introducción)
  - [2. Core del Sistema](#2-core-del-sistema)
    - [2.1 Caso de Uso de Alto Nivel](#21-caso-de-uso-de-alto-nivel)
    - [2.2 Primera Descomposición](#22-primera-descomposición)
    - [2.3 Requisitos Funcionales (RF)](#23-requisitos-funcionales-rf)
    - [2.4 Requisitos No Funcionales (RNF)](#24-requisitos-no-funcionales-rnf)
  - [3. Desarrollo de Casos de Uso por Módulo](#3-desarrollo-de-casos-de-uso-por-módulo)
    - [3.1 CDU01 - Autenticación, Sesiones y Multiperfil](#31-cdu01---autenticación-sesiones-y-multiperfil)
      - [Diagramas de Casos de Uso](#diagramas-de-casos-de-uso)
      - [Actores](#actores)
      - [Casos de Uso Principales](#casos-de-uso-principales)
      - [Subcasos](#subcasos)
      - [Diagramas de Secuencia](#diagramas-de-secuencia)
      - [Diagramas de Actividades](#diagramas-de-actividades)
      - [Diagrama Entidad-Relación](#diagrama-entidad-relación)
      - [Detalles de Flujos (extracto)](#detalles-de-flujos-extracto)
    - [3.2 CDU02 - Planes y Suscripciones](#32-cdu02---planes-y-suscripciones)
      - [Diagrama de Casos de Uso](#diagrama-de-casos-de-uso)
      - [Casos de Uso](#casos-de-uso)
      - [Planes de Suscripción](#planes-de-suscripción)
      - [Diagrama de Actividades](#diagrama-de-actividades)
      - [Diagrama de Secuencia](#diagrama-de-secuencia)
      - [Diagrama Entidad-Relación](#diagrama-entidad-relación-1)
    - [3.3 CDU03 - Búsqueda y Filtros](#33-cdu03---búsqueda-y-filtros)
      - [Diagrama de Casos de Uso](#diagrama-de-casos-de-uso-1)
      - [Casos de Uso](#casos-de-uso-1)
      - [Diagrama de Actividades](#diagrama-de-actividades-1)
      - [Diagrama de Secuencia](#diagrama-de-secuencia-1)
      - [Diagrama Entidad-Relación](#diagrama-entidad-relación-2)
    - [3.4 CDU04 - Sistema de Calificaciones Dinámico](#34-cdu04---sistema-de-calificaciones-dinámico)
      - [Diagrama de Casos de Uso](#diagrama-de-casos-de-uso-2)
      - [Casos de Uso](#casos-de-uso-2)
      - [Diagrama de Actividades](#diagrama-de-actividades-2)
      - [Diagrama de Secuencia](#diagrama-de-secuencia-2)
      - [Diagrama Entidad-Relación](#diagrama-entidad-relación-3)
    - [3.5 CDU06 - Reproducciones e Historial](#35-cdu06---reproducciones-e-historial)
      - [Diagrama de Casos de Uso](#diagrama-de-casos-de-uso-3)
      - [Casos de Uso](#casos-de-uso-3)
      - [Diagrama de Actividades](#diagrama-de-actividades-3)
      - [Diagrama de Secuencia](#diagrama-de-secuencia-3)
      - [Diagrama Entidad-Relación](#diagrama-entidad-relación-4)
    - [3.6 CDU07 - Notificaciones por Correo](#36-cdu07---notificaciones-por-correo)
      - [Diagrama de Casos de Uso](#diagrama-de-casos-de-uso-4)
      - [Casos de Uso](#casos-de-uso-4)
      - [Tipos de Notificación](#tipos-de-notificación)
      - [Diagrama de Actividades](#diagrama-de-actividades-4)
      - [Diagrama de Secuencia](#diagrama-de-secuencia-4)
      - [Diagrama Entidad-Relación](#diagrama-entidad-relación-5)
    - [3.7 CDU08 - Panel de Administración](#37-cdu08---panel-de-administración)
      - [Diagrama de Casos de Uso](#diagrama-de-casos-de-uso-5)
      - [Casos de Uso](#casos-de-uso-5)
      - [Diagrama de Actividades](#diagrama-de-actividades-5)
      - [Diagrama de Secuencia](#diagrama-de-secuencia-5)
      - [Diagrama Entidad-Relación](#diagrama-entidad-relación-6)
      - [Archivos de Diagramas CDU08](#archivos-de-diagramas-cdu08)
      - [Rutas y Componentes Relacionados](#rutas-y-componentes-relacionados)
      - [Tabla CDU08 - Gestionar Panel de Administración](#tabla-cdu08---gestionar-panel-de-administración)
      - [Tabla CDU08.1 - Validar Sesión y Rol ADMIN](#tabla-cdu081---validar-sesión-y-rol-admin)
      - [Tabla CDU08.2 - Gestionar Contenido](#tabla-cdu082---gestionar-contenido)
      - [Tabla CDU08.2.1 - Agregar Contenido](#tabla-cdu0821---agregar-contenido)
      - [Tabla CDU08.2.2 - Editar Metadatos](#tabla-cdu0822---editar-metadatos)
      - [Tabla CDU08.2.3 - Eliminar Título](#tabla-cdu0823---eliminar-título)
      - [Tabla CDU08.2.4 - Subir Archivos Multimedia](#tabla-cdu0824---subir-archivos-multimedia)
      - [Tabla CDU08.3 - Gestionar Estrenos](#tabla-cdu083---gestionar-estrenos)
      - [Tabla CDU08.3.1 - Programar Estreno](#tabla-cdu0831---programar-estreno)
      - [Tabla CDU08.3.2 - Publicar Contenido Programado](#tabla-cdu0832---publicar-contenido-programado)
      - [Tabla CDU08.4 - Consultar Auditoría](#tabla-cdu084---consultar-auditoría)
      - [Tabla CDU08.4.1 - Exportar CSV](#tabla-cdu0841---exportar-csv)
      - [Tabla CDU08.4.2 - Exportar PDF](#tabla-cdu0842---exportar-pdf)
      - [Persistencia y Auditoría del Módulo](#persistencia-y-auditoría-del-módulo)
  - [4. Vistas Arquitectónicas (4+1)](#4-vistas-arquitectónicas-41)
    - [4.1 Vista de Escenario](#41-vista-de-escenario)
    - [4.2 Vista de Procesos](#42-vista-de-procesos)
    - [4.3 Vista Lógica](#43-vista-lógica)
    - [4.4 Vista de Desarrollo](#44-vista-de-desarrollo)
    - [4.5 Vista Física](#45-vista-física)
  - [5. Arquitectura de Microservicios](#5-arquitectura-de-microservicios)
    - [5.1 Tecnologías y Lenguajes](#51-tecnologías-y-lenguajes)
    - [5.2 API Gateway](#52-api-gateway)
    - [5.3 Seguridad: JWT, Cookies y OAuth](#53-seguridad-jwt-cookies-y-oauth)
    - [5.4 Comunicación gRPC y Contratos Protocol Buffers](#54-comunicación-grpc-y-contratos-protocol-buffers)
  - [6. Modelo Entidad-Relación Global](#6-modelo-entidad-relación-global)
    - [6.1 Resumen de Objetos de Base de Datos](#61-resumen-de-objetos-de-base-de-datos)
      - [Triggers destacados](#triggers-destacados)
      - [Stored Procedures](#stored-procedures)
    - [6.2 Mantenimiento programado de cuentas](#62-mantenimiento-programado-de-cuentas)
    - [6.3 Diagramas ER por Servicio](#63-diagramas-er-por-servicio)
  - [7. Mockups](#7-mockups)
  - [8. Despliegue](#8-despliegue)
  - [9. Toma y Justificación de Decisiones](#9-toma-y-justificación-de-decisiones)
    - [9.1 Arquitectura: Microservicios con comunicación gRPC](#91-arquitectura-microservicios-con-comunicación-grpc)
    - [9.2 Framework Backend principal: NestJS 11 + TypeScript](#92-framework-backend-principal-nestjs-11--typescript)
    - [9.3 Servicios poliglotas: Node.js puro, Go y Python](#93-servicios-poliglotas-nodejs-puro-go-y-python)
    - [9.4 Caché de tasas de cambio: Redis 7 en fx-service](#94-caché-de-tasas-de-cambio-redis-7-en-fx-service)
    - [9.5 Sistema de Bases de Datos: PostgreSQL 15 (database-per-service)](#95-sistema-de-bases-de-datos-postgresql-15-database-per-service)
    - [9.6 Framework Frontend: React 19 + Vite 7](#96-framework-frontend-react-19--vite-7)
    - [9.7 Automatización CI/CD: GitHub Actions + Docker Hub + Helm](#97-automatización-cicd-github-actions--docker-hub--helm)
    - [9.8 Servicios de nube utilizados: Google Cloud Platform + GKE](#98-servicios-de-nube-utilizados-google-cloud-platform--gke)
    - [9.9 Seguridad: JWT, bcrypt, cookies seguras, TLS y Secrets](#99-seguridad-jwt-bcrypt-cookies-seguras-tls-y-secrets)
    - [9.10 Aprovisionamiento de infraestructura: Terraform](#910-aprovisionamiento-de-infraestructura-terraform)
    - [9.11 Automatización de VMs: Ansible](#911-automatización-de-vms-ansible)
    - [9.12 Observabilidad de Logs: ELK Stack](#912-observabilidad-de-logs-elk-stack)
    - [9.13 Observabilidad de Métricas: Prometheus + Grafana](#913-observabilidad-de-métricas-prometheus--grafana)
    - [9.14 Pruebas de Carga Distribuida: Locust](#914-pruebas-de-carga-distribuida-locust)
    - [Tabla resumen](#tabla-resumen)
  - [10. Conclusiones](#10-conclusiones)
  - [11. Documentación Complementaria](#11-documentación-complementaria)

---

## 1. Introducción

**Quetxal TV** es una plataforma digital de streaming de video bajo demanda diseñada bajo una arquitectura de microservicios escalable, tolerante a fallos y desacoplada. La plataforma permite a los usuarios registrarse, adquirir planes de suscripción, explorar un catálogo de películas y series, calificar contenido, reproducir multimedia con seguimiento de progreso y recibir notificaciones por correo electrónico.

La arquitectura utiliza un **backend políglota** con tres lenguajes de programación (TypeScript, Go y Python), comunicación interna mediante **gRPC con Protocol Buffers**, un **API Gateway** como punto de entrada único, y bases de datos **PostgreSQL** independientes por cada microservicio. El despliegue se realiza en contenedores **Docker** orquestados mediante Docker Compose, con un entorno de 3 VMs (Presentación, Negocio y Datos) en Google Cloud Platform.

---

## 2. Core del Sistema

### 2.1 Caso de Uso de Alto Nivel

El siguiente diagrama presenta la visión general del core de Quetxal TV y la interacción de los actores principales con la plataforma:

![Diagrama de Casos de Uso de Alto Nivel](./core/CDU_AltoNivel.svg)

Los actores principales son:

| Actor | Rol |
|---|---|
| **Visitante** | Persona no autenticada que puede registrarse, iniciar sesión y explorar el catálogo. |
| **Usuario (Cliente)** | Cuenta autenticada con suscripción activa que administra perfiles, califica contenido, reproduce multimedia y gestiona su suscripción. |
| **Sistema** | Actor interno que dispara notificaciones automáticas por correo ante eventos de negocio. |

### 2.2 Primera Descomposición

El core se descompone en los siguientes módulos de negocio, cada uno implementado como un microservicio autónomo:

![Diagrama de Primera Descomposición](./core/CDU_PrimeraDescomposición.svg)

| Módulo | Microservicio | Descripción |
|---|---|---|
| CDU01 | auth-service | Autenticación, sesiones y multiperfil |
| CDU02 | subscription-service | Planes y suscripciones |
| CDU03 | catalog-service | Catálogo, búsqueda y filtros |
| CDU04 | rating-service | Sistema de calificaciones dinámico |
| CDU05 | fx-service | Consulta y conversión de divisas |
| CDU06 | history-service | Reproducciones e historial |
| CDU07 | notification-service | Notificaciones por correo |
| CDU08 | api-gateway / catalog-service | Panel de administración, catálogo dinámico, GCS, auditoría y reportes |

### 2.3 Requisitos Funcionales (RF)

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
| RF-10 | Consulta de planes | El sistema debe mostrar los planes de suscripción disponibles: Básico, Estándar y Premium. | Alta |
| RF-11 | Consulta de detalle de plan | El sistema debe permitir revisar las características técnicas, beneficios y precio de cada plan. | Alta |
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
| RF-36 | Acceso al panel administrativo | El sistema debe permitir que usuarios con rol `ADMIN` accedan a rutas protegidas `/admin/*` para gestionar el catálogo. | Alta |
| RF-37 | Validación de rol administrador | El sistema debe validar sesión y rol `ADMIN` antes de permitir operaciones administrativas sobre contenido, estrenos, auditoría o archivos. | Alta |
| RF-38 | Gestión administrativa de contenido | El sistema debe permitir crear, editar, listar y eliminar lógicamente películas o series desde el panel administrativo. | Alta |
| RF-39 | Carga de archivos multimedia | El sistema debe permitir subir posters, backdrops y videos mediante el API Gateway hacia el proveedor de almacenamiento configurado. | Alta |
| RF-40 | Gestión de estrenos programados | El sistema debe permitir programar fechas de estreno y publicar contenido programado de forma manual o automática. | Media |
| RF-41 | Auditoría editorial | El sistema debe registrar acciones administrativas sobre el catálogo, incluyendo creación, actualización, programación, publicación y eliminación lógica. | Alta |
| RF-42 | Consulta de auditoría administrativa | El sistema debe permitir consultar registros de auditoría con filtros por contenido, acción, fecha y paginación. | Media |
| RF-43 | Exportación de reportes administrativos | El sistema debe permitir exportar la auditoría administrativa en formatos CSV y PDF desde el cliente web. | Media |
| RF-44 | Publicación de URLs multimedia | El sistema debe retornar URLs públicas de los archivos cargados para asociarlas al contenido del catálogo. | Alta |
| RF-45 | Clasificación estricta de contenido | El sistema debe clasificar todo contenido multimedia con `clasificacion_edad` dentro del dominio `G`, `PG`, `PG-13` o `R`. | Alta |
| RF-46 | PIN parental por perfil | El sistema debe permitir configurar o eliminar un PIN parental restrictivo de 4 dígitos para perfiles específicos. | Alta |
| RF-47 | Validación parental antes de reproducir | El sistema debe validar control parental antes de iniciar reproducción y bloquear contenido no apto hasta recibir PIN correcto cuando aplique. | Alta |

### 2.4 Requisitos No Funcionales (RNF)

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
| RNF-21 | Contenedores por componente | Cada microservicio, base de datos, caché, API Gateway y cliente web debe contar con su propio `Dockerfile` o configuración de imagen de contenedor. | Portabilidad | Alta |
| RNF-22 | Despliegue automatizado | La topología completa debe poder desplegarse automáticamente mediante Docker Compose para staging y Helm sobre Kubernetes/GKE para producción. | Portabilidad | Alta |
| RNF-23 | Entornos diferenciados | El repositorio debe separar desarrollo local, staging en VMs y producción en Kubernetes mediante configuraciones específicas por ambiente. | Configuración | Alta |
| RNF-24 | Configuración para nube | El entorno cloud debe usar variables de producción, almacenamiento persistente, objetos Kubernetes, políticas de reinicio, probes y recursos por Pod. | Disponibilidad | Alta |
| RNF-25 | Protección de secretos | El 100% de contraseñas, tokens, URLs privadas, llaves de storage e IPs sensibles debe administrarse mediante GitHub Secrets, Kubernetes Secrets o `.env` excluidos del repositorio. | Seguridad | Alta |
| RNF-26 | Gobierno de código | Todo cambio destinado a `main` o `develop` debe integrarse mediante Pull Request revisado y aprobado; no se permiten commits directos. | Mantenibilidad | Alta |
| RNF-27 | Portabilidad | La plataforma debe ejecutarse en los entornos local y cloud definidos sin requerir cambios en el código fuente. | Portabilidad | Alta |
| RNF-28 | Escalabilidad horizontal | Los microservicios sin estado deben permitir la ejecución de múltiples réplicas sin afectar la consistencia de sesiones o datos. | Escalabilidad | Alta |
| RNF-29 | Tolerancia a fallos | El fallo de un microservicio no debe provocar la caída total de la plataforma y debe producir una respuesta de error controlada desde el API Gateway. | Confiabilidad | Alta |
| RNF-30 | Restricción de herramientas de datos | La gestión de las bases de datos no debe utilizar Supabase ni Prisma. | Restricción tecnológica | Alta |
| RNF-31 | Orquestación en Kubernetes | Producción debe ejecutarse sobre GKE usando `Deployments`, `Services`, `ConfigMaps`, `Secrets`, `StatefulSets`, `HPA`, `PDB` e `Ingress`. | Disponibilidad | Alta |
| RNF-32 | Exposición externa controlada | Solo el Ingress Controller debe exponerse mediante `LoadBalancer`; los microservicios, Redis y PostgreSQL deben permanecer internos mediante `ClusterIP`. | Seguridad | Alta |
| RNF-33 | Alta disponibilidad por réplicas | Los servicios stateless deben iniciar con al menos 2 réplicas y estrategia `RollingUpdate` con `maxUnavailable: 0` para evitar interrupciones durante despliegues. | Disponibilidad | Alta |
| RNF-34 | Autoescalado controlado | Los servicios stateless deben soportar HPA entre 2 y 3 réplicas con objetivo de CPU del 70%, ajustado a la capacidad del cluster de 3 nodos. | Escalabilidad | Media |
| RNF-35 | Persistencia en Kubernetes | Las bases PostgreSQL deben desplegarse como `StatefulSet` con PVC y `StorageClass` de nube para conservar datos ante reinicio o reprogramación de Pods. | Persistencia | Alta |
| RNF-36 | TLS administrado | El tráfico externo debe cifrarse mediante TLS gestionado por `cert-manager` y un `ClusterIssuer` compatible con Let's Encrypt. | Seguridad | Alta |
| RNF-37 | CI/CD cloud | Los releases productivos deben construirse, publicarse y desplegarse mediante GitHub Actions, Docker Hub, autenticación contra GCP y Helm. | DevOps | Alta |
| RNF-38 | Almacenamiento multimedia cloud | Los archivos multimedia del catálogo deben almacenarse mediante un proveedor compatible con Cloud Storage, configurado por variables `STORAGE_*` y credenciales inyectadas como secretos. | Almacenamiento | Alta |
| RNF-39 | Descargar Contenido | El sistema debe permitir al usuario Premium descargar contenido multimedia (videos) y almacenarlo localmente en su dispositivo de forma cifrada  para su visualización sin conexión.  | Alta |
| RNF-40 | Ver Contenido Descargado | El sistema debe permitir al usuario visualizar la lista de contenido multimedia que ha descargado previamente. | Media |
| RNF-41 | Eliminar Contenido Descargado | El sistema debe permitir al usuario eliminar contenido multimedia que haya descargado previamente.| Media |
| RNF-42 | Protección de PIN parental | El PIN parental debe almacenarse únicamente como hash y nunca debe exponerse en respuestas del API Gateway ni en contratos cliente. | Seguridad | Alta |
| RNF-43 | Validación parental centralizada | La validación parental debe coordinarse desde API Gateway usando Catalog Service para clasificación y Auth Service para sesión, perfil y PIN vía gRPC. | Seguridad | Alta |

---

## 3. Desarrollo de Casos de Uso por Módulo

### 3.1 CDU01 - Autenticación, Sesiones y Multiperfil

Este módulo cubre el ciclo de acceso a la plataforma, la persistencia de sesiones seguras y la administración de perfiles independientes dentro de una cuenta. Se documenta en dos diagramas separados para mayor claridad: **auth/sesiones** y **multiperfil**.

#### Diagramas de Casos de Uso

**Auth y Sesiones:**

![Casos de uso Auth y Sesiones](./1-autenticacion-sesiones-multiperfil/CDU01_Auth_sesiones.svg)

**Multiperfil:**

![Casos de uso Multiperfil](./1-autenticacion-sesiones-multiperfil/CDU01_Multiperfil.svg)

#### Actores

| Actor | Rol |
|---|---|
| Visitante | Persona no autenticada que puede registrarse o iniciar sesión. |
| Usuario | Cuenta autenticada que administra credenciales, sesiones y perfiles. |

#### Casos de Uso Principales

| Código | Nombre | Descripción |
|---|---|---|
| CDU01.1 | Registrarse | El visitante crea una cuenta usando nombre, correo y contraseña. Se envía correo de confirmación y se asocia a suscripción. |
| CDU01.2 | Iniciar sesión | El visitante ingresa credenciales válidas para obtener una sesión segura y seleccionar un perfil. |
| CDU01.3 | Cerrar sesión | El usuario finaliza su sesión activa, revocando el token/cookie. |
| CDU01.4 | Actualizar credenciales | El usuario cambia sus datos de acceso (correo o contraseña), generando registro de auditoría. |
| CDU01.5 | Consultar perfiles | El usuario visualiza los perfiles asociados a su cuenta. |
| CDU01.6 | Crear perfil | El usuario crea un nuevo perfil dentro de su cuenta (máximo 5 por plan). |
| CDU01.7 | Modificar o eliminar perfil | El usuario actualiza datos de un perfil o lo elimina de su cuenta. |
| CDU01.8 | Seleccionar perfil | El usuario elige el perfil activo para navegar, calificar y reproducir contenido. |
| CDU01.18 | Configurar PIN parental | El usuario configura o elimina un PIN parental restrictivo de 4 dígitos para un perfil específico. |

#### Subcasos

| Código | Nombre | Invocado por |
|---|---|---|
| CDU01.9 | Solicitar confirmación de registro | CDU01.1 |
| CDU01.10 | Validar credenciales | CDU01.2, CDU01.4 |
| CDU01.11 | Crear sesión segura | CDU01.2 |
| CDU01.12 | Auditar cambio de credenciales | CDU01.4 |
| CDU01.13 | Validar sesión activa | CDU01.5, CDU01.6, CDU01.7 |
| CDU01.14 | Validar límite de perfiles | CDU01.6 |
| CDU01.15 | Validar pertenencia de perfil | CDU01.7, CDU01.8 |
| CDU01.16 | Activar perfil en sesión | CDU01.8 |
| CDU01.19 | Validar acceso parental | CDU06.1 |

#### Diagramas de Secuencia

**Auth y Sesiones:**

![Secuencias Auth y Sesiones](./1-autenticacion-sesiones-multiperfil/secuencias_auth_sesiones.svg)

**Multiperfil:**

![Secuencias Multiperfil](./1-autenticacion-sesiones-multiperfil/secuencias_multiperfil.svg)

#### Diagramas de Actividades

**Auth y Sesiones:**

![Actividades Auth y Sesiones](./1-autenticacion-sesiones-multiperfil/actividades_auth_sesiones.svg)

**Multiperfil:**

![Actividades Multiperfil](./1-autenticacion-sesiones-multiperfil/actividades_multiperfil.svg)

#### Diagrama Entidad-Relación

![ER Auth Service](./1-autenticacion-sesiones-multiperfil/entidad-relacion.svg)

El ER del microservicio se limita a las entidades propias de CDU01: `usuarios`, `sesiones_usuario` y `perfiles`. La tabla `perfiles` incluye `pin_parental_hash` como valor opcional para control parental; el PIN de 4 dígitos se almacena únicamente como hash y nunca se expone al cliente. La suscripción se mantiene como dependencia externa de CDU02, por lo que no se modela como tabla interna de este microservicio.

#### Detalles de Flujos (extracto)

**CDU01.1 - Registrarse:**
- **Flujo principal:** El visitante solicita crear una cuenta, el sistema valida los datos, verifica que el correo no esté registrado, almacena la contraseña como hash, crea la cuenta, ejecuta CDU01.9 (confirmación) y redirige a CDU02 (suscripción).
- **Flujo alterno A1:** Correo ya registrado - el sistema rechaza el registro.
- **Flujo alterno A2:** Datos inválidos - el sistema solicita corregir campos.
- **Reglas de negocio:** Cada correo identifica una única cuenta; la contraseña nunca se almacena en texto plano; la suscripción pertenece a la cuenta, no a perfiles individuales.

**CDU01.2 - Iniciar sesión:**
- **Flujo principal:** El visitante ingresa credenciales, se ejecuta validación (CDU01.10), se crea sesión segura (CDU01.11), se devuelve cookie segura y se muestran los perfiles.
- **Flujo alterno A1:** Credenciales incorrectas - el sistema rechaza el acceso.
- **Reglas de calidad:** Las cookies de sesión deben usar `HttpOnly`, `Secure` y `SameSite` (RNF-08).

---

### 3.2 CDU02 - Planes y Suscripciones

Este módulo gestiona los planes de suscripción (Básico, Estándar, Premium), el procesamiento de pagos, la administración de cuenta y la conversión de divisas mediante FX-Service.

#### Diagrama de Casos de Uso

![Casos de Uso CDU02](./2-planes-suscripcion/CDU02_gestion_planes.svg)

#### Casos de Uso

| Código | Nombre | Descripción |
|---|---|---|
| CDU02.1 | Ver planes con precios | Muestra los tres planes con precios en USD por defecto. Soporta conversión a moneda local. |
| CDU02.2 | Seleccionar moneda local | Permite cambiar la moneda de visualización mediante el FX-Service (CDU02.8). |
| CDU02.3 | Adquirir plan | Permite a un visitante seleccionar y comprar un plan. Incluye verificación de sesión y procesamiento de pago. |
| CDU02.4 | Procesar pago | Gestiona la captura de datos de pago y genera registro de transacción. |
| CDU02.5 | Administrar cuenta | Panel de gestión con estado de suscripción, cambio de plan y cancelación. |
| CDU02.6 | Cambiar plan | Upgrade (inmediato) o downgrade (siguiente ciclo) del plan de suscripción. |
| CDU02.7 | Cancelar suscripción | La cancelación no es inmediata: el acceso se mantiene hasta el fin del período facturado. |
| CDU02.8 | Obtener tipo de cambio | Proceso interno del FX-Service con caché de 3 niveles: Redis primario (TTL 6 min), API externa, Redis respaldo (TTL 24h). |

#### Planes de Suscripción

| Plan | Precio (USD) | Perfiles | Resolución |
|---|---|---|---|
| Básico | $59.99/mes | 1 perfil | SD |
| Estándar | $99.99/mes | 3 perfiles | HD |
| Premium | $149.99/mes | 5 perfiles | 4K |

#### Diagrama de Actividades

![Actividades CDU02](./2-planes-suscripcion/diagrama_actividades_cdu02.svg)

#### Diagrama de Secuencia

![Secuencia CDU02](./2-planes-suscripcion/diagrama_secuencia_cdu02.svg)

#### Diagrama Entidad-Relación

![ER CDU02](./2-planes-suscripcion/er_cdu02.svg)

Las tablas del servicio son `planes`, `suscripciones` y `pagos_suscripcion`. La referencia a `usuario_id` es lógica (sin FK físico) hacia auth-service. El subscription-service consulta el fx-service directamente por gRPC (puerto 50056) para obtener tipos de cambio.

---

### 3.3 CDU03 - Búsqueda y Filtros

Este módulo permite la visualización del catálogo, búsqueda por palabras clave y filtrado por categorías y géneros.

#### Diagrama de Casos de Uso

![Casos de Uso CDU03](./3-Busqueda-filtros/CDU-Busqueda-filtro.svg)

#### Casos de Uso

| Código | Nombre | Descripción |
|---|---|---|
| CDU03.1 | Realizar búsqueda de contenido | El usuario ingresa texto (título, actor, género) y el sistema retorna resultados coincidentes desde el catalog-service vía API Gateway. |
| CDU03.2 | Filtrar catálogo por categorías y géneros | El usuario selecciona filtros (categoría: película/serie; género: acción, comedia, etc.) y el catálogo se actualiza. |
| CDU03.3 | Visualizar detalle de contenido | Muestra la ficha técnica completa: título, año, sinopsis, género, duración, actores/reparto y `clasificacion_edad`. |

**Actor:** Usuario autenticado con perfil activo.

#### Diagrama de Actividades

![Actividades CDU03](./3-Busqueda-filtros/act-Busqueda-filtro.svg)

#### Diagrama de Secuencia

![Secuencia CDU03](./3-Busqueda-filtros/secuencia-Busqueda-Filtro.svg)

#### Diagrama Entidad-Relación

![ER CDU03](./3-Busqueda-filtros/ER_busqueda-filtro.svg)

El catálogo incluye las entidades `contenido`, `generos`, `contenido_generos`, `personas`, `reparto_contenido`, `temporadas` y `episodios`. `contenido.clasificacion_edad` usa dominio estricto `G | PG | PG-13 | R` y alimenta control parental antes de reproducir; no se modela tabla adicional de clasificaciones.

---

### 3.4 CDU04 - Sistema de Calificaciones Dinámico

Este módulo gestiona las calificaciones de contenido por perfil, incluyendo calificación por estrellas (1-5), recomendación (pulgar arriba/abajo) o mixta, y el cálculo dinámico del porcentaje de recomendación global.

> Ver documentación detallada: [docs/4-sistema-calificaciones-dinamico/README.md](./4-sistema-calificaciones-dinamico/README.md)

#### Diagrama de Casos de Uso

![Casos de Uso CDU04](./4-sistema-calificaciones-dinamico/CDU04_Sistema_calificaciones_dinamico.svg)

#### Casos de Uso

| Código | Nombre | Descripción |
|---|---|---|
| CDU04.1 | Calificar contenido | El usuario califica con estrellas (1-5), recomendación (pulgar arriba/abajo) o ambos. Se almacena por perfil mediante upsert. |
| CDU04.2 | Consultar mi calificación | El usuario consulta su propia calificación para un contenido específico. |
| CDU04.3 | Consultar resumen de calificaciones | Se muestra el porcentaje global de recomendación y promedio de estrellas para cada contenido. Soporta consultas en lote. |
| CDU04.4 | Eliminar calificación | El usuario elimina su calificación previamente registrada. Los resúmenes globales se actualizan. |

**Actor:** Usuario autenticado con perfil activo.

#### Diagrama de Actividades

![Actividades CDU04](./4-sistema-calificaciones-dinamico/actividades.svg)

#### Diagrama de Secuencia

![Secuencia CDU04](./4-sistema-calificaciones-dinamico/secuencias.svg)

#### Diagrama Entidad-Relación

![ER CDU04](./4-sistema-calificaciones-dinamico/entidad-relacion.svg)

La entidad principal es `calificaciones`, con una restricción de unicidad por `(perfil_id, contenido_id)`. El tipo de calificación (`ESTRELLAS`, `RECOMENDACION`, `MIXTA`) se determina automáticamente mediante trigger. Las funciones `calcular_promedio_estrellas()` y `calcular_porcentaje_recomendacion()` permiten el cálculo dinámico del resumen global (RF-26, RF-27).

---

### 3.5 CDU06 - Reproducciones e Historial

Este módulo gestiona la reproducción de contenido, el seguimiento de progreso y el historial de visualización por perfil.

#### Diagrama de Casos de Uso

![Casos de Uso CDU06](./6-reproducciones/casos-de-uso.svg)

#### Casos de Uso

| Código | Nombre | Descripción |
|---|---|---|
| CDU 6.1 | Reproducir Contenido | El usuario inicia la visualización. El sistema reanuda desde el último punto guardado o desde el inicio si es la primera vez. |
| CDU 6.1.1 | Validar Control Parental | Subflujo previo a reproducir: consulta `clasificacion_edad` en catálogo y valida PIN parental con Auth Service cuando aplica. |
| CDU 6.2 | Mostrar Historial | Muestra la lista "Seguir Viendo" con las últimas 5 reproducciones y barra de progreso. Excluye contenido completado al 100%. |
| CDU 6.3 | Consultar Progreso | Sub-flujo invocado por el reproductor: verifica si existe progreso guardado y obtiene metadata del catálogo vía gRPC. |
| CDU 6.4 | Guardar Progreso | El reproductor actualiza periódicamente el tiempo de visualización de forma silenciosa vía gRPC. Precisión mínima: 1 minuto. |

#### Diagrama de Actividades

![Actividades CDU06](./6-reproducciones/actividades.svg)

#### Diagrama de Secuencia

![Secuencia CDU06](./6-reproducciones/secuencias.svg)

#### Diagrama Entidad-Relación

![ER CDU06](./6-reproducciones/entidad-relacion.svg)

La comunicación entre history-service y catalog-service se realiza exclusivamente por gRPC. Antes de iniciar reproducción, el API Gateway consulta `clasificacion_edad` en Catalog Service y valida acceso parental con Auth Service. El historial no agrega tablas para control parental; solo registra progreso cuando el acceso fue permitido. El historial tiene un índice parcial optimizado para consultas "Seguir Viendo" (`WHERE completado = FALSE`).

---

### 3.6 CDU07 - Notificaciones por Correo

Este módulo coordina el proceso de creación, validación y envío de correos electrónicos automáticos generados por eventos de negocio.

#### Diagrama de Casos de Uso

![Casos de Uso CDU07](./7-notificaciones-correo/casos_de_uso.svg)

#### Casos de Uso

| Código | Nombre | Descripción |
|---|---|---|
| CDU07 | Gestionar notificaciones por correo | El sistema coordina creación, validación y envío de correos ante eventos de negocio. Actor: Sistema. |
| CDU07.1 | Generar correo electrónico | Construye el contenido del correo según el tipo de notificación y datos del evento recibido. |
| CDU07.2 | Validar datos de correo | Verifica que la solicitud contenga los datos mínimos: correo destino, tipo de notificación y datos obligatorios. |
| CDU07.3 | Solicitar envío de notificación | Ejecuta el envío mediante proveedor SMTP y registra el resultado (PENDIENTE/ENVIADO/FALLIDO). |
| CDU07.4 | Enviar confirmación de registro | Invocado por auth-service tras registro exitoso. Envía correo con token de confirmación. |
| CDU07.5 | Enviar recibo de compra | Invocado por subscription-service tras compra exitosa. Envía recibo con datos de transacción. |
| CDU07.6 | Enviar alerta de nueva publicación | Invocado por catalog-service al publicar contenido. Envía alertas a destinatarios elegibles (bulk). |

#### Tipos de Notificación

| Tipo | Evento desencadenante | Servicio que invoca |
|---|---|---|
| Confirmación de registro | Registro exitoso de cuenta | auth-service |
| Recibo de compra | Compra o contratación de plan | subscription-service |
| Alerta de nueva publicación | Nuevo contenido publicado | catalog-service |

#### Diagrama de Actividades

![Actividades CDU07](./7-notificaciones-correo/actividad_notificaciones_correo.svg)

#### Diagrama de Secuencia

![Secuencia CDU07](./7-notificaciones-correo/secuencia_notificaciones_correo.svg)

#### Diagrama Entidad-Relación

![ER CDU07](./7-notificaciones-correo/er_notificaciones_correo.svg)

La entidad principal es `notificaciones_correo`, que registra cada intento de envío con estado `PENDIENTE`, `ENVIADO` o `FALLIDO`. La comunicación con otros servicios se realiza exclusivamente mediante contratos gRPC (`notification.proto`). Un fallo de correo no revierte la operación de negocio que desencadenó la notificación.

---

### 3.7 CDU08 - Panel de Administración

Este módulo permite que usuarios con rol `ADMIN` gestionen el catálogo desde las rutas `/admin/*` del cliente React. El flujo pasa por `api-gateway`, valida sesión y rol contra `auth-service`, opera sobre `catalog-service`, sube multimedia mediante `StorageService` y registra auditoría editorial y transaccional en PostgreSQL.

#### Diagrama de Casos de Uso

![Casos de Uso CDU08](./8-panel-administracion/CDU08_panel_administracion.svg)

#### Casos de Uso

| Código | Nombre | Descripción |
|---|---|---|
| CDU08 | Gestionar panel de administración | Caso general que agrupa la gestión administrativa de contenido, estrenos, auditoría y reportes. |
| CDU08.1 | Validar sesión y rol ADMIN | `AdminAuthService` valida token Bearer o cookie `qtv_session` y exige rol administrador antes de ejecutar rutas `/api/admin/*`. |
| CDU08.2 | Gestionar contenido | El administrador consulta y mantiene películas o series del catálogo desde la vista administrativa. |
| CDU08.2.1 | Agregar contenido | El administrador registra películas o series con metadatos, géneros, `clasificacion_edad`, poster, backdrop y video. |
| CDU08.2.2 | Editar metadatos | El administrador actualiza datos editoriales, géneros, `clasificacion_edad`, URLs multimedia o estado de publicación del contenido existente. |
| CDU08.2.3 | Eliminar título | El administrador marca contenido como eliminado mediante baja lógica para que no se exponga como contenido activo. |
| CDU08.2.4 | Subir archivos multimedia | El API Gateway recibe archivos `poster`, `backdrop` o `video` y los publica mediante `StorageService`. |
| CDU08.3 | Gestionar estrenos | El administrador y el sistema controlan contenidos con fecha de estreno y estado de publicación. |
| CDU08.3.1 | Programar estreno | El administrador define `fecha_estreno_disponible` y cambia el contenido a estado `programado`. |
| CDU08.3.2 | Publicar contenido programado | El sistema ejecuta publicación automática o manual de títulos programados cuya fecha ya venció. |
| CDU08.4 | Consultar auditoría | El panel consume `GET /api/admin/audit` para listar acciones administrativas con filtros y paginación. |
| CDU08.4.1 | Exportar CSV | El frontend genera un archivo CSV con el log de auditoría filtrado. |
| CDU08.4.2 | Exportar PDF | El frontend genera un reporte PDF con resumen y detalle de auditoría mediante `jsPDF`. |

#### Diagrama de Actividades

![Actividades CDU08](./8-panel-administracion/actividades_panel_administracion.svg)

#### Diagrama de Secuencia

![Secuencia CDU08](./8-panel-administracion/secuencias_panel_administracion.svg)

#### Diagrama Entidad-Relación

![ER CDU08](./8-panel-administracion/entidad-relacion_panel_administracion.svg)

El módulo se ejecuta desde el cliente React bajo rutas `/admin/*`, pasa por `api-gateway`, valida rol contra `auth-service`, sube media con `StorageService` hacia GCS/MinIO y persiste cambios en `catalog-service`. Los triggers de PostgreSQL registran auditoría editorial y transaccional mediante `auditoria_contenido` y `auditoria_transaccional_catalogo`.

#### Archivos de Diagramas CDU08

| Diagrama | Archivo editable | Archivo exportado |
|---|---|---|
| Casos de uso | [CDU08_panel_administracion.drawio](./8-panel-administracion/CDU08_panel_administracion.drawio) | [CDU08_panel_administracion.svg](./8-panel-administracion/CDU08_panel_administracion.svg) |
| Actividades | [actividades_panel_administracion.drawio](./8-panel-administracion/actividades_panel_administracion.drawio) | [actividades_panel_administracion.svg](./8-panel-administracion/actividades_panel_administracion.svg) |
| Secuencias | [secuencias_panel_administracion.drawio](./8-panel-administracion/secuencias_panel_administracion.drawio) | [secuencias_panel_administracion.svg](./8-panel-administracion/secuencias_panel_administracion.svg) |
| Entidad-Relación | [entidad-relacion_panel_administracion.drawio](./8-panel-administracion/entidad-relacion_panel_administracion.drawio) | [entidad-relacion_panel_administracion.svg](./8-panel-administracion/entidad-relacion_panel_administracion.svg) |

#### Rutas y Componentes Relacionados

| Componente | Responsabilidad |
|---|---|
| Cliente React | Presenta el panel administrativo, formularios de contenido, estrenos y reportes. |
| `api-gateway` | Expone las rutas `/api/admin/*`, valida rol administrador y orquesta llamadas a catálogo, autenticación y almacenamiento. |
| `AdminAuthService` | Extrae token Bearer o cookie `qtv_session`, valida sesión y exige rol `ADMIN`. |
| `StorageService` | Sube archivos `poster`, `backdrop` y `video` hacia el proveedor configurado y retorna la URL pública. |
| `catalog-service` | Persiste contenido, temporadas, episodios, géneros, clasificación de edad, estados de publicación y auditoría. |
| PostgreSQL Catálogo | Ejecuta triggers de auditoría sobre `contenido` y tablas relacionadas del catálogo. |

| Ruta | Método | Caso de uso |
|---|---|---|
| Acceso a `/admin/*` | Cliente | CDU08.1 Validar sesión y rol ADMIN |
| `/api/admin/content` | `GET` | CDU08.2 Gestionar contenido |
| `/api/admin/content` | `POST` | CDU08.2.1 Agregar contenido |
| `/api/admin/content/:id` | `PUT` | CDU08.2.2 Editar metadatos |
| `/api/admin/content/:id` | `DELETE` | CDU08.2.3 Eliminar título |
| `/api/admin/upload` | `POST` | CDU08.2.4 Subir archivos multimedia |
| `/api/admin/content/:id/schedule` | `POST` | CDU08.3.1 Programar estreno |
| `/api/admin/content/publish-scheduled` | `POST` | CDU08.3.2 Publicar contenido programado |
| `/api/admin/audit` | `GET` | CDU08.4 Consultar auditoría |
| Exportación CSV desde panel | Cliente | CDU08.4.1 Exportar CSV |
| Exportación PDF desde panel | Cliente | CDU08.4.2 Exportar PDF |

#### Tabla CDU08 - Gestionar Panel de Administración

| Campo | Detalle |
|---|---|
| Nombre | Gestionar panel de administración |
| Código | CDU08 |
| Actores | Administrador, Sistema |
| Descripción | El administrador accede a una interfaz protegida para gestionar catálogo, archivos multimedia, estrenos programados, auditoría y reportes. |
| Precondiciones | El usuario cuenta con sesión válida y rol `ADMIN`. El `api-gateway`, `auth-service`, `catalog-service` y almacenamiento multimedia se encuentran disponibles. |
| PostCondiciones | Los cambios administrativos quedan persistidos en catálogo y registrados en auditoría cuando corresponde. |
| Flujo principal | 1. El administrador ingresa al panel administrativo. 2. El sistema valida la sesión y confirma el rol `ADMIN`. 3. El administrador selecciona una operación de contenido, estreno, auditoría o reporte. 4. El `api-gateway` ejecuta el caso de uso correspondiente contra los servicios internos. 5. El sistema actualiza el catálogo, genera auditoría y muestra el resultado en el panel. |
| Flujo alterno | A1: sesión inválida, el sistema retorna `401`. A2: rol no autorizado, el sistema retorna `403`. A3: error en servicio interno, el sistema retorna una respuesta controlada sin exponer detalles sensibles. |
| Reglas de negocio | Solo usuarios con rol `ADMIN` pueden ejecutar rutas `/api/admin/*`. Las acciones editoriales sobre `contenido` deben quedar registradas en `auditoria_contenido`. El estado de publicación solo puede ser `borrador`, `programado`, `publicado` o `eliminado`. |
| Reglas de calidad | El módulo debe separar autenticación, almacenamiento y persistencia de catálogo. Las operaciones administrativas deben ser trazables mediante usuario responsable y timestamp. Los errores deben manejarse con respuestas controladas para el panel. |

#### Tabla CDU08.1 - Validar Sesión y Rol ADMIN

| Campo | Detalle |
|---|---|
| Nombre | Validar sesión y rol ADMIN |
| Código | CDU08.1 |
| Actores | Administrador, `AdminAuthService`, `auth-service` |
| Descripción | El sistema valida que la solicitud administrativa provenga de una sesión auténtica y que el usuario tenga rol `ADMIN`. |
| Precondiciones | El usuario intenta acceder al panel o ejecutar una ruta `/api/admin/*`. La solicitud incluye token Bearer o cookie `qtv_session`. |
| PostCondiciones | La operación continúa con el identificador del administrador o se bloquea con error de autorización. |
| Flujo principal | 1. El administrador abre una pantalla protegida o ejecuta una acción administrativa. 2. El `api-gateway` recibe la solicitud con credenciales. 3. `AdminAuthService` extrae el token desde header o cookie. 4. El servicio valida la sesión contra `auth-service`. 5. El sistema confirma que el usuario posee rol `ADMIN`. 6. El `api-gateway` propaga `admin_user_id` hacia las operaciones de catálogo que requieren auditoría. |
| Flujo alterno | A1: token ausente, el sistema retorna `401`. A2: token inválido o expirado, el sistema bloquea la operación administrativa. A3: usuario sin rol administrador, el sistema retorna `403`. |
| Reglas de negocio | Todas las rutas `/api/admin/*` requieren validación previa. El rol `ADMIN` es obligatorio para crear, editar, eliminar, programar, publicar, consultar auditoría y subir archivos. El identificador del administrador debe enviarse al catálogo cuando la acción pueda generar auditoría. |
| Reglas de calidad | La validación debe centralizarse en `AdminAuthService`. Los errores de autenticación no deben exponer detalles internos. La validación debe funcionar con token Bearer y cookie de sesión. |

#### Tabla CDU08.2 - Gestionar Contenido

| Campo | Detalle |
|---|---|
| Nombre | Gestionar contenido |
| Código | CDU08.2 |
| Actores | Administrador |
| Descripción | El administrador consulta y mantiene películas o series del catálogo, incluyendo metadatos, géneros, URLs multimedia y eliminación lógica. |
| Precondiciones | El administrador cuenta con rol `ADMIN`. El `catalog-service` se encuentra disponible. |
| PostCondiciones | El catálogo refleja las altas, cambios o bajas lógicas realizadas desde el panel. |
| Flujo principal | 1. El administrador ingresa a películas o series desde el panel. 2. El panel consulta `GET /api/admin/content` para listar registros administrativos. 3. El administrador selecciona agregar, editar, eliminar o subir multimedia. 4. El `api-gateway` valida permisos y ejecuta el subcaso correspondiente. 5. El panel actualiza la vista con el resultado devuelto por catálogo. |
| Flujo alterno | A1: sin contenido, el panel muestra una lista vacía. A2: error de catálogo, el sistema presenta un error controlado. A3: filtro sin coincidencias, el panel conserva la operación sin modificar datos. |
| Reglas de negocio | La gestión de contenido agrupa altas, actualizaciones, eliminaciones y subida de multimedia. La consulta administrativa puede filtrar por `estado_publicacion`. El contenido eliminado no debe tratarse como contenido activo. |
| Reglas de calidad | La lista administrativa debe paginarse mediante `page` y `limit`. Las acciones de escritura deben propagar `admin_user_id`. El panel debe reflejar los cambios sin requerir acceso directo a la base de datos. |

#### Tabla CDU08.2.1 - Agregar Contenido

| Campo | Detalle |
|---|---|
| Nombre | Agregar contenido |
| Código | CDU08.2.1 |
| Actores | Administrador |
| Descripción | El administrador registra una película o serie con metadatos editoriales, géneros y URLs multimedia iniciales. |
| Precondiciones | El administrador está autenticado con rol `ADMIN`. Los géneros seleccionados existen en el catálogo. |
| PostCondiciones | El nuevo título queda registrado en `contenido` y relacionado con sus géneros. |
| Flujo principal | 1. El administrador abre el formulario de nuevo contenido. 2. Ingresa título, sinopsis, tipo, año, duración, `clasificacion_edad`, poster, backdrop, video y géneros. 3. El panel envía `POST /api/admin/content`. 4. El `api-gateway` agrega `admin_user_id` desde la sesión validada. 5. El `catalog-service` valida clasificación e inserta el contenido y sus relaciones de género. 6. El trigger registra la acción `CREATE` en `auditoria_contenido`. |
| Flujo alterno | A1: datos incompletos, el sistema rechaza la solicitud o retorna error de creación. A2: género no existente, el contenido se crea solo con las relaciones válidas por base de datos. A3: `clasificacion_edad` inválida, se rechaza valor fuera de `G`, `PG`, `PG-13` o `R`. A4: fallo de catálogo, la transacción se revierte y retorna error controlado. |
| Reglas de negocio | `tipo_contenido` debe ser `pelicula` o `serie`. `clasificacion_edad` debe pertenecer a `G | PG | PG-13 | R`. Si se envía `fecha_estreno_disponible`, el contenido queda `programado`; de lo contrario queda `publicado`. El administrador responsable se propaga mediante `admin_user_id`. |
| Reglas de calidad | La creación debe ejecutarse dentro de una transacción. La respuesta debe devolver el contenido normalizado con fechas serializadas. La auditoría no debe depender de acciones manuales del frontend. |

#### Tabla CDU08.2.2 - Editar Metadatos

| Campo | Detalle |
|---|---|
| Nombre | Editar metadatos |
| Código | CDU08.2.2 |
| Actores | Administrador |
| Descripción | El administrador actualiza datos editoriales, géneros, URLs multimedia o estado de publicación de un contenido existente. |
| Precondiciones | El contenido existe y no está eliminado. El administrador cuenta con rol `ADMIN`. |
| PostCondiciones | El contenido queda actualizado y el cambio queda auditado. |
| Flujo principal | 1. El administrador selecciona un título existente. 2. Modifica los campos necesarios desde el panel. 3. El panel envía `PUT /api/admin/content/:id`. 4. El `api-gateway` valida rol y propaga `admin_user_id`. 5. El `catalog-service` valida `clasificacion_edad` cuando viene en la solicitud, actualiza campos modificados y reemplaza géneros cuando se envían. 6. El trigger registra acción `UPDATE`, `SCHEDULE`, `PUBLISH` o `DELETE` según la transición. |
| Flujo alterno | A1: contenido no encontrado, el sistema retorna error de contenido inexistente o eliminado. A2: sin campos modificables, la operación conserva el registro y retorna el estado actual. A3: `clasificacion_edad` inválida, se rechaza valor fuera de `G`, `PG`, `PG-13` o `R`. A4: error de base de datos, la transacción se revierte. |
| Reglas de negocio | No se edita contenido con `eliminado_en` definido. Las relaciones de género se reemplazan solo cuando el campo `generos` viene en la solicitud. Si se modifica `clasificacion_edad`, debe pertenecer a `G | PG | PG-13 | R`. Las transiciones de publicación se auditan con estado anterior y nuevo. |
| Reglas de calidad | La actualización debe ser parcial para no sobrescribir campos no enviados. El sistema debe preservar trazabilidad del usuario administrador. Las fechas deben retornarse en formato serializable para el cliente. |

#### Tabla CDU08.2.3 - Eliminar Título

| Campo | Detalle |
|---|---|
| Nombre | Eliminar título |
| Código | CDU08.2.3 |
| Actores | Administrador |
| Descripción | El administrador retira un título del catálogo mediante eliminación lógica. |
| Precondiciones | El contenido existe, no está eliminado y el usuario tiene rol `ADMIN`. |
| PostCondiciones | El contenido queda con `estado_publicacion = eliminado`, `eliminado_en` definido y deja de mostrarse como contenido activo. |
| Flujo principal | 1. El administrador solicita eliminar un título. 2. El panel confirma la acción. 3. El panel envía `DELETE /api/admin/content/:id`. 4. El `api-gateway` valida rol y envía el identificador del administrador. 5. El `catalog-service` marca el contenido como eliminado. 6. El trigger registra acción `DELETE` en auditoría. |
| Flujo alterno | A1: contenido inexistente, el sistema indica que no fue encontrado o ya estaba eliminado. A2: cancelación del administrador, el panel no ejecuta la solicitud. A3: error transaccional, la eliminación se revierte. |
| Reglas de negocio | La eliminación es lógica, no física, para conservar historial y relaciones. El contenido eliminado no debe exponerse en cartelera normal. La auditoría debe conservar el estado anterior y nuevo. |
| Reglas de calidad | La acción debe requerir confirmación visual en el panel. La operación debe ser idempotente ante títulos ya eliminados. La respuesta debe evitar información sensible de base de datos. |

#### Tabla CDU08.2.4 - Subir Archivos Multimedia

| Campo | Detalle |
|---|---|
| Nombre | Subir archivos multimedia |
| Código | CDU08.2.4 |
| Actores | Administrador |
| Descripción | El administrador sube archivos de poster, backdrop o video para usarlos como URLs multimedia del contenido. |
| Precondiciones | El administrador está autenticado. El proveedor de almacenamiento está configurado. El archivo respeta el límite `STORAGE_MAX_UPLOAD_BYTES`. |
| PostCondiciones | El archivo queda almacenado y el sistema retorna una URL para asociarla al contenido. |
| Flujo principal | 1. El administrador selecciona archivo y tipo multimedia. 2. El panel envía `POST /api/admin/upload` con `FormData` y campo `kind`. 3. El `api-gateway` valida rol administrador. 4. `StorageService` sube el archivo al almacenamiento configurado. 5. El sistema retorna `{ success: true, url }`. 6. El panel usa la URL en creación o edición de contenido. |
| Flujo alterno | A1: archivo ausente, el sistema retorna `400`. A2: tipo inválido, el sistema rechaza valores distintos de `poster`, `backdrop` o `video`. A3: fallo de almacenamiento, el sistema retorna error controlado y no actualiza contenido. |
| Reglas de negocio | Solo se permiten tipos multimedia declarados en `MediaKind`. La subida de archivo no crea contenido por sí misma. La URL resultante debe asociarse luego mediante creación o edición de contenido. |
| Reglas de calidad | La carga debe usar almacenamiento en memoria con límite de tamaño. El módulo debe abstraer el proveedor de almacenamiento detrás de `StorageService`. Los errores de subida deben ser comprensibles para el panel. |

#### Tabla CDU08.3 - Gestionar Estrenos

| Campo | Detalle |
|---|---|
| Nombre | Gestionar estrenos |
| Código | CDU08.3 |
| Actores | Administrador, Sistema |
| Descripción | El administrador y el sistema controlan la programación y publicación de títulos con fecha de estreno disponible. |
| Precondiciones | Existen contenidos no eliminados en el catálogo. El administrador posee rol `ADMIN` para ejecutar acciones manuales. |
| PostCondiciones | Los contenidos programados o publicados reflejan su estado actualizado en el catálogo. |
| Flujo principal | 1. El administrador abre la vista de estrenos. 2. El panel lista contenido con estado de publicación relevante. 3. El administrador programa una fecha o publica contenido elegible. 4. El `api-gateway` valida permisos y llama al subcaso correspondiente. 5. El catálogo actualiza estado, fechas y auditoría. |
| Flujo alterno | A1: sin estrenos programados, el panel muestra estado vacío. A2: contenido no elegible, el sistema no cambia el estado del registro. A3: error de catálogo, el panel muestra error controlado. |
| Reglas de negocio | La gestión de estrenos agrupa programación y publicación de contenido. Solo contenido no eliminado puede cambiar de estado de estreno. La publicación depende de `fecha_estreno_disponible`. |
| Reglas de calidad | El proceso debe permitir ejecución manual y automática de publicación. Las transiciones deben quedar auditadas. El panel debe distinguir contenido programado, publicado y pasado. |

#### Tabla CDU08.3.1 - Programar Estreno

| Campo | Detalle |
|---|---|
| Nombre | Programar estreno |
| Código | CDU08.3.1 |
| Actores | Administrador |
| Descripción | El administrador define una fecha de disponibilidad futura para un título del catálogo. |
| Precondiciones | El contenido existe y no está eliminado. La fecha de estreno se recibe en `fecha_estreno_disponible`. |
| PostCondiciones | El contenido queda con `estado_publicacion = programado` y fecha de estreno registrada. |
| Flujo principal | 1. El administrador selecciona un contenido. 2. Define la fecha de estreno disponible. 3. El panel envía `POST /api/admin/content/:id/schedule`. 4. El `api-gateway` valida rol y propaga `admin_user_id`. 5. El `catalog-service` actualiza estado y fecha. 6. El trigger registra acción `SCHEDULE`. |
| Flujo alterno | A1: contenido eliminado, el sistema rechaza la programación. A2: fecha inválida, la base de datos o servicio retorna error controlado. A3: error transaccional, el cambio se revierte. |
| Reglas de negocio | Programar un estreno cambia el estado a `programado`. Solo contenido no eliminado puede programarse. La fecha programada se usa luego para publicación automática o manual. |
| Reglas de calidad | La operación debe registrar administrador responsable. El panel debe poder filtrar contenido por estado de publicación. El estado resultante debe quedar disponible para auditoría y reportes. |

#### Tabla CDU08.3.2 - Publicar Contenido Programado

| Campo | Detalle |
|---|---|
| Nombre | Publicar contenido programado |
| Código | CDU08.3.2 |
| Actores | Administrador, Sistema |
| Descripción | El sistema publica contenidos programados cuya fecha de estreno ya venció, ya sea por acción manual del administrador o por tarea automática. |
| Precondiciones | Existe contenido con `estado_publicacion = programado`, `fecha_estreno_disponible <= NOW()` y sin eliminación lógica. |
| PostCondiciones | Los contenidos elegibles quedan `publicado` y registran `publicado_en`. |
| Flujo principal | 1. El administrador solicita publicar programados o el cron se ejecuta automáticamente. 2. El sistema invoca `publishScheduledContent`. 3. El `catalog-service` filtra contenido programado con fecha vencida. 4. Actualiza estado a `publicado` y asigna `publicado_en` si no existía. 5. El trigger registra acción `PUBLISH`. 6. El sistema retorna la cantidad de registros afectados. |
| Flujo alterno | A1: sin contenido elegible, el sistema retorna éxito con `affected_count = 0`. A2: publicación manual de un id no elegible, no se modifica ningún registro. A3: error interno, la transacción se revierte. |
| Reglas de negocio | Solo se publica contenido programado cuya fecha ya venció. La tarea automática del `SchedulerService` se ejecuta cada minuto. La publicación manual puede recibir un `id` opcional para un contenido específico. |
| Reglas de calidad | La publicación automática debe ser tolerante a no encontrar registros. El proceso debe registrar cantidad de contenidos autopublicados. La operación debe conservar trazabilidad cuando existe administrador responsable. |

#### Tabla CDU08.4 - Consultar Auditoría

| Campo | Detalle |
|---|---|
| Nombre | Consultar auditoría |
| Código | CDU08.4 |
| Actores | Administrador |
| Descripción | El administrador consulta el log de acciones editoriales registradas sobre el catálogo y puede exportar los resultados. |
| Precondiciones | Existen registros en `auditoria_contenido` o la consulta puede retornar una lista vacía. El usuario tiene rol `ADMIN`. |
| PostCondiciones | El panel muestra eventos auditados con fecha, acción, título relacionado, usuario administrador y cambios relevantes. |
| Flujo principal | 1. El administrador abre el módulo de reportes o auditoría. 2. Define filtros opcionales por contenido, acción o rango de fechas. 3. El panel invoca `GET /api/admin/audit`. 4. El `api-gateway` valida rol y consulta `catalog-service`. 5. El `catalog-service` lee `auditoria_contenido` con paginación. 6. El `api-gateway` enriquece el nombre del administrador mediante `auth-service` cuando es posible. 7. El panel muestra los resultados y habilita exportación CSV o PDF. |
| Flujo alterno | A1: sin resultados, el panel muestra una lista vacía. A2: usuario no resoluble, se muestra el identificador abreviado del administrador. A3: filtros inválidos, el sistema retorna error controlado o ignora valores no enviados. |
| Reglas de negocio | La consulta acepta filtros `contenido_id`, `accion`, `desde`, `hasta`, `page` y `limit`. Las acciones auditadas permitidas son `CREATE`, `UPDATE`, `SCHEDULE`, `PUBLISH` y `DELETE`. La auditoría editorial se limita al dominio de catálogo del panel administrativo. |
| Reglas de calidad | La consulta debe estar paginada. El panel no debe depender de consultas directas a la base de datos. La ausencia de datos del usuario no debe romper la respuesta de auditoría. |

#### Tabla CDU08.4.1 - Exportar CSV

| Campo | Detalle |
|---|---|
| Nombre | Exportar CSV |
| Código | CDU08.4.1 |
| Actores | Administrador |
| Descripción | El administrador descarga un archivo CSV con los registros de auditoría filtrados en el panel. |
| Precondiciones | El panel ya consultó registros mediante `GET /api/admin/audit`. El navegador permite generar y descargar archivos locales. |
| PostCondiciones | Se descarga un archivo `reporte-auditoria-YYYY-MM-DD.csv` con los datos de auditoría visibles o filtrados. |
| Flujo principal | 1. El administrador aplica filtros de auditoría. 2. El panel mantiene la lista filtrada de registros. 3. El administrador selecciona exportar CSV. 4. El frontend construye encabezados y filas a partir de los registros filtrados. 5. El navegador descarga el archivo CSV con codificación compatible. |
| Flujo alterno | A1: sin datos, el panel genera un CSV sin filas de auditoría o mantiene la acción sin cambios. A2: error de consulta previa, la exportación se bloquea hasta obtener datos válidos. A3: descarga bloqueada, el panel conserva los datos para reintentar. |
| Reglas de negocio | El CSV se genera con datos de `auditoria_contenido` expuestos por el panel. El archivo debe respetar filtros activos de búsqueda, acción y fechas. La exportación no modifica datos del sistema. |
| Reglas de calidad | El CSV debe incluir columnas clave de fecha, acción, contenido, administrador y resumen. La generación debe ejecutarse en cliente sin crear transacción adicional en catálogo. El archivo debe poder abrirse en hojas de cálculo comunes. |

#### Tabla CDU08.4.2 - Exportar PDF

| Campo | Detalle |
|---|---|
| Nombre | Exportar PDF |
| Código | CDU08.4.2 |
| Actores | Administrador |
| Descripción | El administrador descarga un reporte PDF con resumen visual y detalle de las acciones administrativas filtradas. |
| Precondiciones | El panel ya consultó registros mediante `GET /api/admin/audit`. La dependencia `jsPDF` está disponible en el cliente. |
| PostCondiciones | Se descarga un archivo `reporte-auditoria-YYYY-MM-DD.pdf` con el reporte de auditoría. |
| Flujo principal | 1. El administrador aplica filtros de auditoría. 2. El panel calcula totales y registros exportables. 3. El administrador selecciona exportar PDF. 4. El frontend crea el documento mediante `jsPDF`. 5. El reporte agrega encabezado, métricas, tabla de registros y mensaje cuando no hay datos. 6. El navegador descarga el archivo PDF. |
| Flujo alterno | A1: sin datos, el PDF incluye el mensaje "No hay registros para exportar". A2: error de consulta previa, el panel no exporta hasta recuperar datos válidos. A3: descarga bloqueada, el usuario puede reintentar desde la misma vista. |
| Reglas de negocio | El PDF debe generarse con los registros de auditoría filtrados. El reporte debe incluir información operativa sin alterar el catálogo. La exportación PDF es una acción del cliente, no un endpoint backend adicional. |
| Reglas de calidad | El PDF debe ser legible y conservar columnas clave de auditoría. La generación debe funcionar aunque la lista filtrada esté vacía. El nombre del archivo debe incluir la fecha de generación. |

#### Persistencia y Auditoría del Módulo

El catálogo usa la tabla `contenido` para películas y series, junto con `generos`, `contenido_generos`, `temporadas`, `episodios`, `personas` y `reparto_contenido`. Para el panel administrativo, los campos más relevantes son `clasificacion_edad`, `estado_publicacion`, `fecha_estreno_disponible`, `publicado_en`, `eliminado_en`, `url_poster`, `url_backdrop` y `url_video`. `clasificacion_edad` usa dominio estricto `G | PG | PG-13 | R`; no requiere tabla adicional.

La auditoría principal del CDU08 se registra en `auditoria_contenido`, donde se almacena `tabla_afectada`, `contenido_id`, `usuario_admin_id`, `accion`, `estado_anterior`, `estado_nuevo`, `resumen_cambios` y `creado_en`.

Adicionalmente, `auditoria_transaccional_catalogo` registra cambios `INSERT` y `UPDATE` sobre tablas funcionales del catálogo con estado anterior y nuevo en `JSONB`, cumpliendo la trazabilidad transaccional del módulo.

---

## 4. Vistas Arquitectónicas (4+1)

Las siguientes vistas arquitectónicas siguen el modelo 4+1 de Philippe Kruchten, describiendo el sistema desde múltiples perspectivas complementarias.

### 4.1 Vista de Escenario

La vista de escenarios (o casos de uso) muestra las interacciones principales de los actores con el sistema y cómo las distintas vistas arquitectónicas satisfacen los requerimientos funcionales.

![Vista 4+1 - Escenario](./diagramas/vistamasuno.svg)

### 4.2 Vista de Procesos

La vista de procesos describe la descomposición del sistema en procesos ligeros y pesados, sus interacciones, concurrencia, sincronización y rendimiento.

![Vista de Procesos](./diagramas/vistaprocesos.svg)

### 4.3 Vista Lógica

La vista lógica describe el diseño orientado a objetos o componentes, mostrando las clases principales, sus responsabilidades y las relaciones entre ellas.

![Vista Lógica](./diagramas/vistalogica.svg)

### 4.4 Vista de Desarrollo

La vista de desarrollo (o de implementación) describe la organización del código fuente, los módulos, las capas y las dependencias estáticas entre componentes.

![Vista de Desarrollo - Componentes](./diagramas/diagrama_componentes.svg)

El mantenimiento de cuentas se implementa como script dentro de `auth-service` y delega la selección/eliminación a la función PostgreSQL `purgar_usuarios_inactivos()`.

### 4.5 Vista Física

La vista física describe el mapeo de los componentes de software hacia la infraestructura de hardware, incluyendo la topología de red, nodos de despliegue y comunicación.

![Vista Física](./diagramas/vistaFisica.svg)

En GKE, la purga se despliega como `CronJob` de Kubernetes que reutiliza la imagen de `auth-service`, recibe configuración por `ConfigMap`/`Secret` y opera sobre `auth-service-db`.

---

## 5. Arquitectura de Microservicios

### 5.1 Tecnologías y Lenguajes

Quetxal TV implementa una arquitectura de microservicios políglota con tres lenguajes de programación, cumpliendo el requisito RNF-03:

| Servicio | Lenguaje | Framework | Puerto gRPC | Puerto HTTP |
|---|---|---|---|---|
| api-gateway | TypeScript (Node 20) | NestJS 11 | -- (cliente) | 3000 |
| auth-service | TypeScript (Node 20) | NestJS 11 | 50051 | -- |
| subscription-service | TypeScript (Node 20) | NestJS 11 | 50052 | 3002 |
| catalog-service | TypeScript (Node 20) | `@grpc/grpc-js` (raw) | 50053 | -- |
| notification-service | TypeScript (Node 20) | NestJS 11 (pnpm) | 50054 | 3004 |
| rating-service | Python 3.12 | `grpcio` (raw) | 50055 | -- |
| fx-service | TypeScript (Node 20) | NestJS 11 | 50056 | 3001 |
| history-service | Go 1.22 | `google.golang.org/grpc` | 50057 | -- |
| client | TypeScript (Node 20) | React 19 + Vite 7 | -- | 80 (Nginx) |

**Bases de datos:**

| Base de datos | Motor | Puerto | Servicio propietario |
|---|---|---|---|
| auth-service-db | PostgreSQL 15 | 5432 | auth-service |
| subscription-service-db | PostgreSQL 15 | 5434 | subscription-service |
| catalog-service-db | PostgreSQL 15 | 5432 | catalog-service |
| rating-service-db | PostgreSQL 15 | 5432 | rating-service |
| history-service-db | PostgreSQL 15 | 5432 | history-service |
| notification-service-db | PostgreSQL 15 | 5432 | notification-service |
| redis | Redis 7 | 6379 | fx-service |

### 5.2 API Gateway

El **API Gateway** (`api-gateway`, puerto 3000) es el único punto de entrada para todas las solicitudes de clientes externos (RNF-06). Su responsabilidad es:

1. Recibir solicitudes HTTP/REST desde el frontend (client).
2. Validar la sesión del usuario mediante JWT.
3. Traducir las solicitudes HTTP a llamadas gRPC hacia los microservicios correspondientes.
4. Coordinar validaciones transversales como control parental antes de reproducir contenido.
5. Retornar las respuestas al cliente en formato JSON.

Ningún microservicio backend se expone directamente al cliente; toda comunicación pasa por el gateway.

### 5.3 Seguridad: JWT, Cookies y OAuth

La seguridad de la plataforma se implementa en múltiples capas:

**JWT (JSON Web Tokens):**
- El `auth-service` genera tokens JWT al iniciar sesión exitosamente.
- El token contiene claims como `user_id`, `session_id` y `active_profile_id`.
- El API Gateway valida el JWT en cada solicitud protegida y propaga la identidad a los microservicios (RNF-07).

**Cookies de sesión seguras:**
- Las cookies se configuran con atributos `HttpOnly`, `Secure` y `SameSite` (RNF-08).
- El hash del token se almacena en la tabla `sesiones_usuario` para validación server-side.
- El cierre de sesión revoca el token marcándolo como `revoked = true`.

**OAuth:**
- La plataforma soporta delegación de autorización con proveedores externos cuando es necesario (RNF-09).

**Control parental:**
- El PIN parental pertenece al perfil y se almacena como `pin_parental_hash`.
- El PIN de 4 dígitos nunca se devuelve al cliente ni se guarda en texto plano.
- La reproducción consulta `clasificacion_edad` en Catalog Service y valida acceso parental con Auth Service vía API Gateway/gRPC.

### 5.4 Comunicación gRPC y Contratos Protocol Buffers

Toda la comunicación síncrona interna entre microservicios se realiza mediante **gRPC** con contratos estrictos de **Protocol Buffers** (RNF-04, RNF-05). Los archivos `.proto` se almacenan en `src/protobufs/`:

| Archivo Proto | Servicio gRPC | RPCs | Consumidores |
|---|---|---|---|
| `auth.proto` | `AuthService` | RegisterUser, Login, Logout, ValidateToken, UpdateCredentials, ListProfiles, CreateProfile, UpdateProfile, DeleteProfile, SelectProfile, SetProfileParentalPin, ClearProfileParentalPin, CheckParentalAccess, GetUser | api-gateway, notification-service |
| `subscription.proto` | `SubscriptionService` | EnsureAccountSubscription, GetAccountSubscriptionStatus, GetPlans, ProcessPayment, CancelSubscription, ChangePlan, GetSubscriptionDetail | api-gateway, auth-service |
| `catalog_service.proto` | `CatalogService` | GetGenres, GetFilters, SearchContent, GetContentDetail | api-gateway, history-service |
| `rating.proto` | `RatingService` | UpsertRating, GetProfileRating, GetContentSummary, GetContentSummaries, DeleteRating | api-gateway |
| `fx_service.proto` | `FXService` | GetExchangeRate, GetMultipleRates, ConvertAmount | api-gateway, subscription-service |
| `history_service.proto` | `HistoryService` | GetPlaybackProgress, ListRecentHistory, SaveProgress | api-gateway |
| `notification.proto` | `NotificationService` | SendRegistrationConfirmation, SendPurchaseReceipt, SendNewContentAlert | auth-service, subscription-service, catalog-service |

**Flujo de comunicación típico:**

```
Client (React) --HTTP/REST--> API Gateway (NestJS) --gRPC--> Microservicio Backend
                                    |
                                    v
                              Microservicio Backend --gRPC--> Otro Microservicio
                              (ej: subscription-service --gRPC--> fx-service:50056)
```

---

## 6. Modelo Entidad-Relación Global

La plataforma consta de 6 bases de datos PostgreSQL independientes (una por microservicio propietario de datos), sin foreign keys cruzadas entre servicios. La integridad referencial inter-servicio se garantiza a nivel de aplicación mediante validación gRPC.

### 6.1 Resumen de Objetos de Base de Datos

| Servicio | Tablas | Triggers | Vistas | Funciones/Procedures |
|---|---|---|---|---|
| auth-service | `usuarios`, `sesiones_usuario`, `perfiles`, `auditoria_credenciales` | `trg_validar_limite_perfiles`, `trg_auditar_cambio_credenciales` | `vw_cuentas_perfiles` | `contar_perfiles_usuario()`, `registrar_usuario_con_perfil_inicial()`, `purgar_usuarios_inactivos()` |
| subscription-service | `planes`, `suscripciones`, `pagos_suscripcion` | `trg_validar_plan_activo`, `trg_calcular_proximo_cobro`, `trg_auditar_cambio_estado_suscripcion` | `vw_suscripciones_activas`, `vw_resumen_pagos`, `vw_planes_estadisticas` | `activar_suscripcion()`, `cancelar_suscripcion()`, `registrar_pago_suscripcion()`, `obtener_suscripcion_activa_usuario()` |
| catalog-service | `contenido`, `generos`, `contenido_generos`, `personas`, `reparto_contenido`, `temporadas`, `episodios` | `trg_validar_generos_contenido`, `trg_validar_temporada_episodios` | `vw_catalogo_contenido`, `vw_series_con_episodios`, `vw_generos_populares` | `obtener_contenido_con_generos()`, `buscar_contenido_por_genero()`, `obtener_reparto_contenido()`, `obtener_serie_completa()` |
| rating-service | `calificaciones` | `trg_calificaciones_set_metadata` | `vw_resumen_calificaciones` | `calcular_promedio_estrellas()`, `calcular_porcentaje_recomendacion()`, `upsertCalificacion()` |
| history-service | `historial_reproduccion` | `trg_historial_created_at`, `trg_historial_updated_at` | `vw_historial_por_perfil`, `vw_contenido_mas_reproducido`, `vw_progreso_global_contenido` | `upsert_historial_reproduccion()`, `consultar_progreso()`, `listar_historial_reciente()`, `marcar_como_completado()` |
| notification-service | `notificaciones_correo` | `trg_set_enviado_en_notificacion_correo` | `vw_notificaciones_correo_resumen` | `fn_registrar_notificacion_correo()`, `fn_actualizar_estado_notificacion_correo()`, `fn_normalizar_uuid_notificacion()` |

**Totales:** 14 tablas, 10 triggers, 13 vistas, 19 funciones/procedimientos almacenados.

#### Triggers destacados

| Trigger | Tabla | Propósito |
|---|---|---|
| `trg_validar_limite_perfiles` | `perfiles` | Previene crear más de 5 perfiles por usuario (RNF-10). |
| `trg_auditar_cambio_credenciales` | `usuarios` | Registra en `auditoria_credenciales` todo cambio de correo o contraseña (RNF-19). |
| `trg_validar_plan_activo` | `suscripciones` | Valida que el plan seleccionado esté activo antes de insertar suscripción. |
| `trg_calcular_proximo_cobro` | `suscripciones` | Calcula automáticamente la fecha de próximo cobro (+30 días). |
| `trg_auditar_cambio_estado_suscripcion` | `suscripciones` | Registra `finalizado_en` al cancelar o vencer la suscripción. |
| `trg_calificaciones_set_metadata` | `calificaciones` | Auto-determina el tipo de calificación y timestamps. |
| `trg_validar_generos_contenido` | `contenido_generos` | Valida que todo contenido tenga al menos un género. |
| `trg_validar_temporada_episodios` | `episodios` | Valida que los episodios solo pertenezcan a series. |
| `trg_set_enviado_en_notificacion_correo` | `notificaciones_correo` | Auto-registra `enviado_en` cuando el estado cambia a `ENVIADO`. |

#### Stored Procedures

| Procedimiento | Servicio | Propósito |
|---|---|---|
| `registrar_usuario_con_perfil_inicial()` | auth-service | Crea usuario y perfil inicial en una transacción atómica. |
| `purgar_usuarios_inactivos()` | auth-service | Purga permanentemente cuentas no administradoras sin actividad reciente. |
| `activar_suscripcion()` | subscription-service | Crea suscripción activa y registra primer pago. |
| `cancelar_suscripcion()` | subscription-service | Cancela suscripción si está activa o pendiente de cancelación. |
| `upsert_historial_reproduccion()` | history-service | INSERT-or-UPDATE del progreso de reproducción. |
| `upsertCalificacion()` | rating-service | INSERT-or-UPDATE de calificación por perfil/contenido. |

### 6.2 Mantenimiento programado de cuentas

El `auth-service` incluye un `CronJob` de Kubernetes para depurar cuentas de usuario inactivas. La tarea ejecuta `node dist/maintenance/run-inactive-user-cleanup.js` y llama la función PostgreSQL `purgar_usuarios_inactivos`, que calcula la última actividad con `MAX(sesiones_usuario.create_at)` o `usuarios.create_at` cuando no existen sesiones, y elimina permanentemente cuentas `USER` que superan el umbral configurado.

La ventana por defecto es de 7 días (`AUTH_CLEANUP_INACTIVE_DAYS=7`) y el job se agenda cada 5 minutos para facilitar la calificación. Los usuarios `ADMIN` quedan excluidos de la purga.

### 6.3 Diagramas ER por Servicio

**Auth Service:**

![ER Auth Service](./1-autenticacion-sesiones-multiperfil/entidad-relacion.svg)

**Subscription Service:**

![ER Subscription Service](./2-planes-suscripcion/er_cdu02.svg)

**Catalog Service:**

![ER Catalog Service](./3-Busqueda-filtros/ER_busqueda-filtro.svg)

**Rating Service:**

![ER Rating Service](./4-sistema-calificaciones-dinamico/entidad-relacion.svg)

**History Service:**

![ER History Service](./6-reproducciones/entidad-relacion.svg)

**Notification Service:**

![ER Notification Service](./7-notificaciones-correo/er_notificaciones_correo.svg)

---

## 7. Mockups

Los mockups de la interfaz de usuario de Quetxal TV fueron diseñados en **Figma** e incluyen 14 pantallas que cubren el flujo completo de la aplicación.

> Ver documentación detallada: [docs/mockups/README.md](./mockups/README.md)

| Pantalla | Descripción |
|---|---|
| Landing Page | Página de bienvenida pública con presentación de la plataforma. |
| Login | Formulario de inicio de sesión con email y contraseña. |
| Registro | Formulario de creación de cuenta nueva. |
| Elegir Perfil | Selector de perfil tras autenticarse. |
| Elegir Plan | Comparación y selección de planes de suscripción. |
| Detalles del Pago | Formulario de datos de pago para completar la suscripción. |
| Detalles de Suscripción | Resumen del plan activo, renovación y gestión. |
| Catálogo | Vista principal con contenido destacado y recomendaciones. |
| Películas | Listado y búsqueda del catálogo de películas. |
| Series | Listado y búsqueda del catálogo de series. |
| Ver Detalles de Película | Ficha técnica: sinopsis, reparto, calificación y reproducción. |
| Reproductor | Reproductor de video con controles de playback. |
| Historial | Contenido visto recientemente por el perfil activo. |
| Mi Cuenta | Gestión de perfiles, datos personales y suscripción. |

---

## 8. Despliegue

La plataforma se despliega en **3 VMs** en Google Cloud Platform siguiendo una arquitectura de 3 capas:

```
Internet --> [VM1 Presentación] --> Red privada --> [VM2 Negocio] --> Red privada --> [VM3 Datos]
              IP pública                         gRPC expuesto                    Solo TCP
```

| Capa | VM | Servicios | Puertos |
|---|---|---|---|
| Presentación | VM1 | client (Nginx), api-gateway | 80, 3000 |
| Negocio | VM2 | auth, subscription, catalog, rating, fx, notification, history, redis | 50051-50057, 3001, 3002, 3004, 6379 |
| Datos | VM3 | 6x PostgreSQL | 5432-5437 |

> Ver guía completa de despliegue: [docs/DEPLOY.md](./DEPLOY.md)
>
> Ver diagrama de flujo CI/CD y arquitectura de bloques: [docs/flujo_y_bloques.md](./flujo_y_bloques.md)

### 8.1 Cadena de aprovisionamiento IaC

La fase de despliegue se ejecuta en tres pasos con responsabilidades separadas:

| Paso | Herramienta | Directorio | Responsabilidad | Documentación |
|---|---|---|---|---|
| 1 | Terraform | `infra/terraform/` | Levantar topología de GCP (VPC, GKE, VMs, buckets) | [docs/infra/TERRAFORM.md](./infra/TERRAFORM.md) |
| 2 | Ansible | `infra/ansible/` | Aprovisionar software dentro de las VMs (PostgreSQL, add-ons de K8s) | [docs/infra/ANSIBLE.md](./infra/ANSIBLE.md) |
| 3 | Helm + kubectl | `deployment/kubernetes/` | Desplegar microservicios, observabilidad y monitoring | [docs/DEPLOY.md](./DEPLOY.md) |

### 8.2 Observabilidad post-deploy

Una vez desplegada la plataforma, los dos stacks de observabilidad entran en operación automática:

| Stack | Directorio | Función | Documentación |
|---|---|---|---|
| ELK | `deployment/kubernetes/charts/observability/` | Logs transaccionales y auditoría | [docs/observability/ELK.md](./observability/ELK.md) |
| Prometheus + Grafana | `deployment/kubernetes/charts/monitoring/` | Métricas en tiempo real (CPU, RAM, latencia, RPS) | [docs/observability/PROMETHEUS.md](./observability/PROMETHEUS.md) |

Las pruebas de carga con Locust se ejecutan bajo demanda o por CI contra la stack desplegada:

| Suite | Directorio | Función | Documentación |
|---|---|---|---|
| Locust | `tests/load/` | 100 usuarios / 3 min con reporte HTML | [docs/observability/LOAD-TESTING.md](./observability/LOAD-TESTING.md) |

---

## 9. Toma y Justificación de Decisiones

Esta sección documenta las decisiones técnicas fundamentales tomadas para la implementación de **Quetxal TV** (plataforma de streaming VOD), respondiendo ¿Qué se eligió?, ¿Por qué se tomó esa decisión? y ¿Para qué sirve en el contexto de la plataforma?

### 9.1 Arquitectura: Microservicios con comunicación gRPC

**¿Qué?**

Quetxal TV se implementa como un conjunto de microservicios independientes (`api-gateway`, `auth-service`, `subscription-service`, `notification-service`, `fx-service`, `catalog-service`, `history-service`, `rating-service`) más un cliente web. El **API Gateway** es el único punto de entrada HTTP/REST; internamente todos los servicios se comunican mediante **gRPC**, con contratos definidos en archivos `.proto` ubicados en `src/protobufs/`.

**¿Por qué?**
- El dominio se divide en capacidades claramente separadas (autenticación, catálogo, suscripciones, calificaciones, historial, notificaciones, tasas de cambio), de modo que cada una puede desarrollarse, desplegarse y escalar por separado.
- gRPC usa contratos `.proto` fuertemente tipados y serialización binaria (Protocol Buffers), lo que da llamadas internas más rápidas y ligeras que REST/JSON, con un contrato explícito y versionable compartido entre servicios escritos en distintos lenguajes (TypeScript, Go, Python).
- Se eligió gRPC síncrono en lugar de un broker de mensajería porque los casos de uso (login, comprar suscripción, consultar catálogo) requieren una **respuesta inmediata**, no procesamiento diferido en cola.
- El patrón de API Gateway concentra el acceso externo en un solo punto, ocultando la complejidad interna y evitando el acoplamiento directo entre el frontend y cada servicio.

**¿Para qué?**
- Escalar de forma independiente cada servicio según su carga (p. ej. el catálogo puede recibir más tráfico que las notificaciones).
- Aislar fallos: un problema en un servicio no derriba al resto del sistema.
- Permitir un stack poliglota: usar el lenguaje más adecuado para cada problema sin obligar a un lenguaje único.

---

### 9.2 Framework Backend principal: NestJS 11 + TypeScript

**¿Qué?**

NestJS 11 sobre TypeScript es el framework backend usado en la mayoría de los servicios: `api-gateway`, `auth-service`, `subscription-service`, `notification-service` y `fx-service`. TypeScript es un superset tipado de JavaScript que compila a JavaScript estándar.

**¿Por qué NestJS sobre Express o Fastify puros?**
- Su arquitectura modular obliga a separar controladores, servicios y repositorios desde el inicio, algo esencial en un sistema con múltiples microservicios independientes.
- El paquete `@nestjs/microservices` permite declarar el transporte gRPC directamente en la configuración del módulo (`ClientsModule.register()`), sin mezclarlo con la lógica de negocio, reduciendo el código repetitivo para registrar clientes y controladores gRPC.
- El decorador `@GrpcMethod()` convierte un método de servicio en un handler gRPC con una sola línea, manteniendo las mismas convenciones que un controlador REST.
- La inyección de dependencias facilita reemplazar implementaciones para pruebas y desacoplar módulos entre sí.
- El tipado estático de TypeScript detecta errores de integración entre microservicios en tiempo de compilación: si un contrato gRPC cambia, el compilador señala los puntos a actualizar antes de ejecutar el código.

**Decisión por microservicio (NestJS):**

| Servicio | Herramientas clave | Razón específica de la elección |
|---|---|---|
| `api-gateway` | `@nestjs/microservices`, `ClientGrpc`, `@nestjs/platform-express` | Enruta peticiones REST hacia los microservicios internos vía gRPC; único punto de entrada que elimina el acoplamiento directo entre frontend y servicios. No tiene base de datos propia. |
| `auth-service` | `jsonwebtoken` (JWT), `bcryptjs`, `pg` (PostgreSQL) | Maneja registro, login y multiperfil; JWT permite autenticación stateless verificable por el gateway y `bcryptjs` guarda las contraseñas como hash seguro (`contrasena_hash`). |
| `subscription-service` | `pg` (PostgreSQL), `ClientGrpc` | Gestiona planes y suscripciones; al comprar un plan llama por gRPC a `fx-service` (conversión de moneda) y a `notification-service` (envío de correo). |
| `notification-service` | `nodemailer`, `pg` (PostgreSQL), **pnpm** | Envía correos (confirmaciones, avisos de suscripción) con `nodemailer` y expone un endpoint HTTP de health en el puerto 3004 además de gRPC. |
| `fx-service` | `axios` + `@nestjs/axios`, `ioredis` (Redis) | Obtiene tasas de cambio de una API externa con `axios` y las cachea en Redis; ver sección 9.4. |

**¿Para qué?**
- Mantener una estructura y convenciones consistentes en todos los servicios TypeScript, reduciendo la carga cognitiva del equipo.
- Permitir que cada servicio escale de forma independiente sin que el framework lo impida.
- Conservar una separación clara de responsabilidades: el Controller recibe la solicitud, el Service ejecuta la lógica y el acceso a datos queda aislado.

---

### 9.3 Servicios poliglotas: Node.js puro, Go y Python

**¿Qué?**

No todos los servicios usan NestJS. `catalog-service` está en **Node.js + TypeScript con gRPC puro** (sin framework HTTP), `history-service` en **Go 1.22** y `rating-service` en **Python**. Todos exponen gRPC y (los que persisten) usan PostgreSQL.

**¿Por qué cada elección?**
- **`catalog-service`: Node.js / TypeScript con gRPC puro:** es un servidor gRPC directo (`@grpc/grpc-js` + `@grpc/proto-loader`) que arranca con `startGrpcServer`, **sin Express ni NestJS ni ningún servidor HTTP**. Su responsabilidad es acotada (servir el catálogo de contenido) y su superficie de dependencias es mínima (`@grpc/grpc-js`, `@grpc/proto-loader`, `pg`, `dotenv`, `tsx`). Al solo necesitar exponer endpoints gRPC, no requiere el peso de un framework: el servidor gRPC nativo basta y mantiene el servicio liviano y de arranque rápido.
- **`history-service`: Go 1.22:** el historial de reproducción es de **alta escritura y lectura frecuente**, donde la concurrencia eficiente (goroutines) y el bajo consumo de recursos de Go son ventajosos. Usa **SQL crudo** con el driver `lib/pq` (sin ORM), lo que da control total sobre las consultas y máximo rendimiento.
- **`rating-service`: Python:** expone un servicio gRPC independiente (`grpcio`, `grpcio-tools`) sobre PostgreSQL con `psycopg` 3. Python es idóneo para la lógica de **cálculo dinámico de calificaciones** por su expresividad y su ecosistema orientado a procesamiento de datos, lo que facilita evolucionar la fórmula de puntuación.

**¿Para qué?**
- Aprovechar las fortalezas de cada herramienta en el problema que mejor resuelve (rendimiento concurrente en historial, mínima sobrecarga en catálogo, expresividad en cálculo de calificaciones).
- Demostrar y aprovechar la naturaleza poliglota que habilita la arquitectura de microservicios, gracias a que gRPC define un contrato común entre lenguajes distintos.

---

### 9.4 Caché de tasas de cambio: Redis 7 en fx-service

**¿Qué?**

El `fx-service` usa **Redis 7** (cliente `ioredis`) como almacén de caché para las tasas de cambio que obtiene de una API externa mediante `axios`. Es el único servicio que **no** usa PostgreSQL para su almacenamiento.

**¿Por qué Redis y no PostgreSQL?**
- Las tasas de cambio son **datos volátiles y de solo lectura** provenientes de un proveedor externo, no datos relacionales propios del dominio; persistirlas en una base relacional no aporta valor.
- Redis es un almacén **en memoria** con **expiración nativa (TTL)** y latencia muy baja, ideal para cachear estos valores y evitar llamar a la API externa en cada petición.
- La implementación (`src/fx-service/src/fx/cache.service.ts` y `config/configuration.ts`) usa una estrategia de **doble TTL**:
  - **TTL corto** (`CACHE_TTL`, ~360 s): valor fresco que se sirve normalmente.
  - **TTL largo** (`FALLBACK_TTL`, 86400 s = 24 h): copia de respaldo.
- Si la API externa falla o no responde, el servicio **sirve la copia de respaldo** marcándola con `isFallback: true` (`fx.service.ts`) en lugar de devolver un error.

**¿Para qué?**
- Reducir la latencia y el costo de las conversiones de moneda al no consultar la API externa en cada llamada.
- Dar **tolerancia a fallos**: el sistema sigue operando con la última tasa conocida aunque el proveedor externo esté caído, sin romper el flujo de compra de suscripciones.

---

### 9.5 Sistema de Bases de Datos: PostgreSQL 15 (database-per-service)

**¿Qué?**

PostgreSQL 15 es el motor relacional de todos los servicios que requieren persistencia: `auth-service`, `subscription-service`, `catalog-service`, `rating-service`, `history-service` y `notification-service`. Cada microservicio tiene su **propia instancia aislada** (`auth_service_db`, `subscription_service_db`, `catalog_service_db`, `rating_service_db`, `history_service_db`, `notification_service_db`), confirmado en `docker-compose.local.yml` con imágenes `postgres:15-alpine` independientes.

**¿Por qué PostgreSQL?**
- Los datos del dominio son **relacionales y estructurados** (usuarios, perfiles, planes, suscripciones, calificaciones, historial), con integridad referencial y consultas que se benefician de SQL.
- Las **transacciones ACID** son indispensables en flujos como la compra de suscripción: si un paso falla, la operación se revierte sin dejar datos inconsistentes.
- Los `CHECK constraints` y `foreign keys` se validan a nivel de motor, añadiendo una capa de integridad que no depende del código de la aplicación.
- Es maduro, gratuito, open source, y los drivers (`pg` en Node, `lib/pq` en Go, `psycopg` en Python) son los más probados en producción para cada lenguaje.

**¿Por qué una instancia por servicio?**
- **Independencia de esquemas:** `auth-service` puede evolucionar su modelo de usuarios sin requerir migraciones coordinadas con los demás servicios.
- **Escalabilidad diferenciada:** si las consultas de catálogo crecen más que las de autenticación, se les asignan más recursos sin afectar al resto.
- **Aislamiento de fallos:** una migración fallida en la base de un servicio no deja inoperativos a los demás.

**¿Para qué?**
- Garantizar consistencia transaccional en operaciones críticas (compra de suscripción, registro de usuario).
- Mantener el desacoplamiento entre servicios también a nivel de datos: ningún servicio accede directamente a la base de datos de otro.
- Ejecutar consultas relacionales eficientes (filtros de catálogo, historial por perfil) en una sola query SQL.
- Centralizar reglas de negocio críticas en la base de datos (validación de límite de perfiles, cálculo de próximo cobro, auditoría de cambios de estado) para que se cumplan independientemente del servicio o cliente que invoque la operación.

---

### 9.6 Framework Frontend: React 19 + Vite 7

**¿Qué?**

El cliente (`src/client`) es una SPA en **React 19 + Vite 7 con TypeScript**, con `shadcn/ui` sobre primitivas Radix UI, `Tailwind CSS 4`, `framer-motion`, `react-router-dom 7` e iconografía `lucide-react` / hugeicons.

**¿Por qué React?**
- El modelo de componentes permite encapsular estado y presentación en unidades reutilizables (tarjetas de contenido, carruseles, reproductor), reduciendo duplicación a lo largo de las vistas.
- El ecosistema de React incluye librerías maduras que el proyecto usa directamente: `react-router-dom` para rutas, `framer-motion` para animaciones, `shadcn/ui` + Radix para componentes accesibles y `lucide-react` para iconos.
- Es totalmente compatible con TypeScript, manteniendo la coherencia de tipos en todo el stack.

**¿Por qué Vite sobre Create React App o Next.js?**
- Vite ofrece HMR (Hot Module Replacement) casi instantáneo en desarrollo, acelerando la iteración de UI.
- Genera un build optimizado con tree-shaking y code splitting automático.
- Quetxal TV es una SPA con autenticación del lado del cliente; no requiere SSR, por lo que Next.js sería innecesariamente complejo.
- Su configuración es mínima comparada con webpack, reduciendo el tiempo de setup y mantenimiento.

**¿Para qué?**
- Implementar de forma natural la navegación entre vistas (landing, catálogo, películas, series, detalle, reproductor, perfil, cuenta) con React Router.
- Desplegar el frontend como archivos estáticos en un contenedor nginx con el output de `vite build`, sin depender de un servidor Node.js para servir las páginas.

---

### 9.7 Automatización CI/CD: GitHub Actions + Docker Hub + Helm

**¿Qué?**

La automatización del ciclo de integración y despliegue se implementa con **GitHub Actions**. El workflow `.github/workflows/ci.yml` ejecuta pruebas por lenguaje, construye imágenes Docker y despliega staging en 3 VMs. El workflow `.github/workflows/cd-release.yml` construye imágenes versionadas y despliega producción en GKE mediante **Helm**.

**¿Por qué GitHub Actions?**
- Está integrado directamente con el repositorio, por lo que puede reaccionar a `push`, `pull_request` y ramas `release-*` sin infraestructura adicional de CI.
- Permite definir matrices de ejecución para servicios Node.js, Go y Python, manteniendo un pipeline único aunque el backend sea políglota.
- Se integra con acciones oficiales y mantenidas para Docker, GCP, GKE y Helm: `docker/login-action`, `docker/build-push-action`, `google-github-actions/auth`, `google-github-actions/get-gke-credentials` y `azure/setup-helm`.
- Centraliza secretos operativos en GitHub Secrets, evitando almacenar credenciales en el repositorio.

**Flujo CI/CD seleccionado:**

| Flujo | Archivo | Disparador | Función |
|---|---|---|---|
| CI + staging | `.github/workflows/ci.yml` | `push` a `develop` y `pull_request` a `main` | Ejecuta pruebas, genera cobertura, construye imágenes y despliega staging en VMs. |
| CD release | `.github/workflows/cd-release.yml` | `push` a ramas `release-*` | Extrae versión, respalda bases de datos, construye imágenes versionadas y despliega producción en GKE. |

**¿Para qué?**
- Garantizar que cada cambio pase por pruebas automatizadas antes de construir y desplegar imágenes.
- Publicar imágenes Docker reproducibles por servicio en Docker Hub usando tags por commit o versión.
- Automatizar el despliegue de producción con `helm upgrade --install`, `--atomic`, `--wait` y `--timeout`, reduciendo el riesgo de despliegues parciales.
- Separar el flujo de staging (`develop`) del flujo productivo (`release-*`), evitando que cambios no liberados lleguen a producción.

---

### 9.8 Servicios de nube utilizados: Google Cloud Platform + GKE

**¿Qué?**

La plataforma usa **Google Cloud Platform** como proveedor de nube. Para producción se utiliza **Google Kubernetes Engine (GKE)** como plataforma de orquestación, con un cluster de 3 nodos `e2-standard-2`. Para staging existe una arquitectura alternativa de 3 VMs separadas por capa: presentación, negocio y datos.

**Servicios y componentes utilizados:**

| Servicio / componente | Uso en Quetxal TV |
|---|---|
| GKE | Ejecuta los Pods de microservicios, frontend, Redis, PostgreSQL e Ingress Controller. |
| Compute Engine | Soporta el ambiente staging basado en 3 VMs. |
| LoadBalancer de Kubernetes | Expone el `nginx-ingress` hacia Internet. |
| Persistent Disk / StorageClass `standard` | Provee almacenamiento persistente para los `StatefulSet` PostgreSQL. |
| Workload Identity Federation | Permite que GitHub Actions se autentique contra GCP sin guardar llaves estáticas de larga duración. |
| cert-manager + Let's Encrypt | Automatiza certificados TLS para exponer la plataforma por HTTPS. |

**¿Por qué GKE/GCP?**
- GKE reduce la carga operativa de administrar Kubernetes, manteniendo compatibilidad con Helm, Ingress, HPA, StatefulSets y Services estándar.
- Los nodos `e2-standard-2` dan una relación costo/capacidad suficiente para el dimensionamiento definido: microservicios con 2 réplicas base, HPA hasta 3 réplicas y bases PostgreSQL independientes.
- El `LoadBalancer` administrado simplifica la exposición pública del Ingress sin tener que configurar manualmente balanceadores externos.
- Los discos persistentes integrados con `StorageClass` permiten que las bases PostgreSQL mantengan datos aunque los Pods se reprogramen.
- Workload Identity Federation evita depender de credenciales permanentes en GitHub Actions, reduciendo el riesgo de exposición de secretos.

**¿Para qué?**
- Desplegar Quetxal TV en un entorno escalable, replicable y compatible con Kubernetes estándar.
- Separar ambientes: staging en VMs para validación y producción en GKE para operación con orquestación, autoescalado y despliegues controlados.
- Habilitar HTTPS, balanceo de carga, almacenamiento persistente y despliegues automatizados desde el pipeline.

---

### 9.9 Seguridad: JWT, bcrypt, cookies seguras, TLS y Secrets

**¿Qué?**

La seguridad de Quetxal TV se implementa en varias capas: autenticación con **JWT**, hash de contraseñas con **bcryptjs**, manejo de sesión mediante cookies seguras, comunicación externa por **HTTPS/TLS**, aislamiento de servicios internos por Kubernetes `ClusterIP` y gestión de credenciales mediante **GitHub Secrets** y **Kubernetes Secrets**.

**Mecanismos seleccionados:**

| Mecanismo | Uso |
|---|---|
| JWT | Representa la identidad autenticada del usuario y permite validar sesiones sin estado compartido entre servicios. |
| `bcryptjs` | Guarda contraseñas como hash, no como texto plano. |
| Cookies `HttpOnly`, `Secure`, `SameSite` | Reducen exposición del token ante XSS, fuerzan envío seguro y mitigan CSRF. |
| API Gateway | Centraliza validación de entrada y evita que el frontend invoque directamente microservicios internos. |
| Kubernetes `ClusterIP` | Mantiene microservicios y bases de datos accesibles solo dentro del cluster. |
| TLS con cert-manager | Cifra el tráfico externo entre usuarios e Ingress. |
| GitHub Secrets | Protege credenciales usadas por CI/CD: Docker Hub, GCP, SMTP, JWT, DB y storage. |
| Kubernetes Secrets | Inyecta credenciales sensibles en Pods sin dejarlas fijas en los manifiestos. |

**¿Por qué estos mecanismos?**
- JWT encaja con una arquitectura de microservicios porque la identidad puede verificarse sin consultar una sesión central en cada petición.
- `bcryptjs` aplica hashing adaptativo, adecuado para proteger contraseñas incluso si una base de datos queda expuesta.
- Las cookies seguras reducen riesgos comunes en aplicaciones web: lectura del token desde JavaScript, envío por HTTP o reutilización cross-site no deseada.
- El API Gateway permite aplicar controles de autenticación/autorización en el borde lógico del backend y mantener ocultos los servicios internos.
- Kubernetes Secrets y GitHub Secrets separan configuración sensible del código fuente, cumpliendo el principio de no versionar credenciales.
- TLS protege credenciales, tokens y datos personales durante el tránsito desde el cliente hasta el Ingress.

**¿Para qué?**
- Autenticar usuarios y propagar su identidad de forma consistente entre frontend, API Gateway y servicios internos.
- Autorizar operaciones según usuario, perfil, suscripción y rol funcional, evitando que un cliente acceda a recursos que no le pertenecen.
- Proteger datos sensibles como contraseñas, JWT, credenciales SMTP, credenciales de base de datos y llaves de almacenamiento.
- Reducir la superficie de ataque al exponer únicamente el Ingress/API Gateway y dejar microservicios, Redis y PostgreSQL dentro de la red interna del cluster.

---

### Tabla resumen

| Servicio | Lenguaje / Framework | Base de datos / Almacén | Justificación breve |
|---|---|---|---|
| api-gateway | NestJS 11 / TypeScript | (sin BD) | Único entrypoint REST; traduce REST a gRPC al resto de servicios. |
| auth-service | NestJS 11 / TypeScript | PostgreSQL 15 | Datos relacionales de usuarios/perfiles; JWT + bcrypt para auth segura; CronJob de purga de cuentas inactivas. |
| subscription-service | NestJS 11 / TypeScript | PostgreSQL 15 | Planes y suscripciones; orquesta fx y notificaciones por gRPC. |
| notification-service | NestJS 11 / TypeScript (pnpm) | PostgreSQL 15 | Envío de correos con nodemailer; pnpm para instalaciones rápidas. |
| fx-service | NestJS 11 / TypeScript | Redis 7 | Cachea tasas de cambio externas con TTL + fallback; datos volátiles. |
| catalog-service | Node.js / TypeScript (gRPC puro) | PostgreSQL 15 | Servidor gRPC directo sin framework HTTP; servicio simple y liviano. |
| history-service | Go 1.22 | PostgreSQL 15 | Alta concurrencia y rendimiento; SQL crudo sin ORM. |
| rating-service | Python | PostgreSQL 15 | Lógica de cálculo dinámico de calificaciones; ecosistema de datos. |
| client | React 19 + Vite 7 / TypeScript | --- | SPA rápida con shadcn/ui, Radix, Tailwind 4 y framer-motion. |

### 9.10 Aprovisionamiento de infraestructura: Terraform

**¿Qué?**

Toda la topología de Google Cloud Platform que soporta la plataforma —VPC, subredes, NAT, firewalls, instancias de base de datos externas, balanceadores y el clúster de GKE— se define como **Infrastructure as Code (IaC)** en archivos `.tf` versionados en `infra/terraform/`. La separación por dominio se hace en módulos (`network/`, `compute/`, `gke/`, `storage/`, `envs/`), con un backend remoto en GCS que guarda el `terraform.tfstate`.

**¿Por qué Terraform?**

- Es el estándar de facto para IaC declarativa en GCP, comparte estado a través del archivo `tfstate` y permite revertir cambios con un solo `terraform destroy`.
- La principal alternativa (Pulumi) requiere mantener un lenguaje de programación completo (TypeScript/Python) en lugar de archivos HCL declarativos, lo que complica las revisiones y la auditoría.
- Terraform entrega visibilidad inmediata del plan de cambios (`terraform plan`) antes de cualquier `apply`, característica invaluable cuando las decisiones de infraestructura deben revisarse antes de ejecutarse.
- El versionado estricto de providers (constraint en `versions.tf`) previene que una actualización automática rompa un plan en producción.
- La estructura modular coincide con el dominio de GCP, lo que mantiene un equipo trabajando en red sin tocar storage, y viceversa.

**¿Para qué?**

- Replicar exactamente la misma topología de nube en staging y producción.
- Auditar quién cambió qué recurso y cuándo (cada `apply` queda en el histórico del bucket GCS).
- Evitar el "snowflake infrastructure": ninguna VM existe sin pasar por código.
- Permitir la destrucción total del entorno (`terraform destroy`) para demos o re-creaciones.

> **Documentación detallada:** [docs/infra/TERRAFORM.md](./infra/TERRAFORM.md) con screenshots de cada recurso GCP levantado.

### 9.11 Automatización de VMs: Ansible

**¿Qué?**

Una vez que Terraform levanta la topología de cómputo, **Ansible** aprovisiona el software dentro de las VMs: PostgreSQL, roles de base de datos, DDLs, add-ons de Kubernetes (`nginx-ingress`, `cert-manager`), y las herramientas base en VMs de desarrollo (Docker, gcloud, kubectl). Los playbooks viven en `infra/ansible/playbooks/` y los roles reutilizables en `infra/ansible/roles/` (common, docker, postgres_stack, db_init, gke_addons, backup).

**¿Por qué Ansible y no Chef/Puppet/Salt?**

- **Modelo agentless:** Ansible no instala un daemon en los nodos administrados, sólo necesita SSH y Python 3 (presentes en cualquier VM Linux moderna). Esto reduce drásticamente la superficie de ataque y simplifica el setup inicial.
- **Sintaxis declarativa en YAML:** los playbooks son legibles como documentación, lo que encaja con la disciplina de IaC que el proyecto ya tiene en Terraform. Chef y Puppet requieren Ruby; Salt requiere aprender su DSL.
- **Estructura de Roles estandarizada** (`tasks/`, `handlers/`, `templates/`, `files/`, `vars/`, `defaults/`, `meta/`) que permite reusar código entre playbooks sin escribir módulos de cero.
- **Handlers** (`notify` + `handlers/main.yml`) que sólo ejecutan tareas cuando hay cambios (ej. reiniciar PostgreSQL sólo si `postgresql.conf` cambió).
- **Idempotencia nativa:** ejecutar el mismo playbook dos veces produce el mismo estado, no un error.

**¿Para qué?**

- Aprovisionar las VMs de base de datos en minutos, repetible y sin intervención manual.
- Cargar las DDLs de cada servicio tras cualquier reinicio de la base.
- Reconfigurar roles de PostgreSQL cuando se añaden permisos.
- Instalar los add-ons críticos del cluster GKE tras un upgrade.

> **Documentación detallada:** [docs/infra/ANSIBLE.md](./infra/ANSIBLE.md) con logs de ejecución y screenshots de los recursos aprovisionados.

### 9.12 Observabilidad de Logs: ELK Stack

**¿Qué?**

Quetxal TV despliega el **ELK Stack** (Elasticsearch + Logstash + Kibana) con un **Filebeat DaemonSet** que recolecta los logs de `stdout`/`stderr` de cada pod. El chart `deployment/kubernetes/charts/observability/` activa/desactiva todo el stack con `--set observability.enabled=true`. Para desarrollo local, `infra/observability/elk/docker-compose.elk.yml` levanta la misma arquitectura vía Docker Compose.

**¿Por qué ELK y no Loki/Promtail o una solución comercial?**

- Kibana ofrece **queries KQL y ES|QL** más expresivas que Promtail/Loki, lo que es crítico para la auditoría transaccional de credenciales (cambios de contraseña, intentos de login, registro de pagos).
- Cada servicio emite **un documento JSON por línea** con un esquema compartido (`ts`, `level`, `msg`, `context`, `service`, `host`, `pid`) garantizado por el logger centralizado en `src/common/logger/`, lo que Kibana parsea sin reglas complicadas.
- Elasticsearch soporta **agregaciones** y **visualizaciones** más potentes que la mayoría de alternativas, adecuado para auditoría con millones de eventos.
- Es **self-hosted y open source**, lo que evita el costo por GB-ingested de Datadog o New Relic, especialmente relevante en un proyecto académico.
- **Persistencia volátil** (`emptyDir` por defecto) en el chart Helm, intercambiable por `PersistentVolumeClaim` para producción.

**¿Para qué?**

- Buscar errores de login con un query como `service: "auth-service" AND level: "error"` y ver el stack trace parseado.
- Auditar quién compró qué plan y cuándo, filtrado por `profile_id`, fecha o plan.
- Visualizar el flujo de un usuario (registro → login → calificación) correlacionando `msg` entre servicios.
- Cumplir el RNF-19 (auditoría de credenciales) con un visor de queries nativo.

> **Documentación detallada:** [docs/observability/ELK.md](./observability/ELK.md).

### 9.13 Observabilidad de Métricas: Prometheus + Grafana

**¿Qué?**

Quetxal TV despliega **Prometheus + Alertmanager + Grafana + node-exporter + kube-state-metrics** como subchart de Helm (`deployment/kubernetes/charts/monitoring/`). Cada servicio expone un endpoint `/metrics` con `prom-client` (Node), `prometheus_client` (Python) o `promhttp` (Go), y Prometheus los scrapea vía anotaciones de Kubernetes (`prometheus.io/scrape`, `prometheus.io/port`, `prometheus.io/path`).

**¿Por qué Prometheus + Grafana?**

- Prometheus es el **estándar de facto en monitorización basada en series temporales** sobre Kubernetes, con descubrimiento automático de pods y un lenguaje de queries (PromQL) maduro.
- El modelo de **scraping activo (pull)** encaja con GKE, donde los pods son efímeros pero el endpoint `/metrics` siempre es alcanzable desde el mismo namespace.
- **node-exporter** (DaemonSet) provee métricas de hardware del nodo (CPU, memoria, disco, red) con un solo binario.
- **kube-state-metrics** traduce el estado de objetos Kubernetes (deployments, pods, HPA) a métricas Prometheus consultables.
- Grafana es open source, soporta **datasources múltiples** (Prometheus + Elasticsearch/Loki) y permite **provisionar dashboards via ConfigMap**, lo que hace la configuración reproducible.
- La alternativa comercial (Datadog, New Relic) entrega el 90% del valor al 10% del costo.

**¿Para qué?**

- Visualizar CPU, memoria, latencia HTTP y RPS por servicio en tableros interactivos.
- Detectar pod crash loops automáticamente vía `kube_pod_container_status_restarts_total` y `CrashLoopBackOff`.
- Alertar cuando el p95 de latencia HTTP supere el SLO del RNF-12/RNF-13.
- Monitorear la salud de los nodos GKE con métricas de hardware en tiempo real (CPU por nodo, RAM, disco, throughput de red).
- Visualizar la telemetría viva del cluster en tableros de Grafana accesibles vía Ingress con basic auth.

> **Documentación detallada:** [docs/observability/PROMETHEUS.md](./observability/PROMETHEUS.md) con los dashboards provisionados.

### 9.14 Pruebas de Carga Distribuida: Locust

**¿Qué?**

Quetxal TV incluye una suite de pruebas de carga con **Locust 2.32.6** definida en `tests/load/locustfile.py` que simula usuarios concurrentes ejecutando los flujos críticos (registro, login, navegación, calificación). El plan por defecto es **100 usuarios durante 3 minutos**, configurable vía Make o workflow de CI. La suite se ejecuta en cada release a través de `.github/workflows/load-test.yml` y produce reportes HTML + CSV.

**¿Por qué Locust y no JMeter/k6/Gatling?**

- **Basado en código Python real:** los flujos de usuario son clases (`QuetxalUser`) que heredan de `HttpUser`, no XML pesado ni DSL gráfico, lo que los hace versionables, revisables y ejecutables en CI.
- **Escala de 1 a millones de usuarios** en una sola máquina, sin necesidad de slaves externos para el rango del proyecto.
- **UI web opcional** (en `localhost:8089`) para debugging interactivo + modo headless para CI.
- **k6** (JavaScript) y **Gatling** (Scala) son alternativas excelentes pero requieren herramientas extra al equipo.
- **JMeter** requiere XML pesado y su dashboard no es open source.

**¿Para qué?**

- Validar los SLOs del RNF-12 (catálogo ≤ 3s) y RNF-13 (auth ≤ 2s) bajo carga representativa.
- Detectar regresiones de performance entre releases (artifact `load-report-{env}.html`).
- Identificar endpoints lentos antes de que lleguen a producción.
- Probar el comportamiento del sistema ante eventos simultáneos (registro masivo, login concurrente).

> **Documentación detallada:** [docs/observability/LOAD-TESTING.md](./observability/LOAD-TESTING.md) con el perfil de usuario, los resultados esperados y los artefactos generados.

---

## 10. Conclusiones

La arquitectura de microservicios de Quetxal TV cumple con todos los principios SOLID y los requisitos arquitectónicos definidos:

1. **Backend políglota:** Se utilizan TypeScript (6 servicios), Go (history-service) y Python (rating-service), comunicándose todos mediante gRPC y Protocol Buffers.
2. **Comunicación desacoplada:** El API Gateway actúa como único punto de entrada (RNF-06), y toda comunicación interna es síncrona vía gRPC (RNF-04).
3. **Seguridad multinivel:** JWT para propagación de identidad, cookies seguras (`HttpOnly`, `Secure`, `SameSite`) y auditoría automática de credenciales mediante triggers de base de datos (RNF-19).
4. **Persistencia robusta:** 14 tablas, 10 triggers, 13 vistas y 19 funciones/procedimientos almacenados distribuidos en 6 bases de datos PostgreSQL independientes, con procedimientos para transacciones, vistas para consultas optimizadas, funciones para cálculos y triggers para auditoría (RNF-18).
5. **Portabilidad:** Despliegue automatizado mediante Docker Compose, con entornos diferenciados para desarrollo local (`docker-compose.local.yml`) y cloud (`docker-compose.cloud.*.yml`) (RNF-22, RNF-23).
6. **Tolerancia a fallos:** FX-Service implementa caché de 3 niveles (Redis + API externa + Redis backup) para garantizar disponibilidad incluso ante fallos de la API externa de divisas (RNF-17).
7. **Trazabilidad:** El notification-service registra cada intento de envío con estado, y el auth-service audita todo cambio de credenciales, cumpliendo con los requisitos de observabilidad y cumplimiento.
8. **Infraestructura como código:** Toda la topología de GCP se declara con Terraform y se aprovisiona con Ansible, replicable entre staging y producción.
9. **Observabilidad operativa:** ELK centraliza logs transaccionales y de auditoría; Prometheus + Grafana monitorean hardware y red en tiempo real; Locust valida los SLOs bajo carga.

---

## 11. Documentación Complementaria

Esta sección agrupa las guías detalladas de las herramientas de infraestructura y observabilidad mencionadas en la sección 8.1 y 8.2. Cada documento sigue el formato **marco teórico → configuración paso a paso → capturas de evidencia → justificación de la elección**.

### 11.1 Infraestructura como código

| Documento | Contenido | Capturas |
|---|---|---|
| [infra/terraform/README.md](../infra/terraform/README.md) | Aprovisionamiento declarativo de GCP (VPC, subredes, NAT, firewalls, GKE, bases externas, VMs, buckets). Marco teórico del `tfstate` y flujo `init → plan → apply`. Walkthrough completo con `init` / `plan` / `apply` y screenshots de cada recurso GCP levantado. | `imgs/00-gcloud-auth.png` → `imgs/11-gcp-buckets.png` |
| [infra/ansible/README.md](../infra/ansible/README.md) | Automatización sin agentes vía SSH, estructura de Playbooks y Roles, ejecución de los 6 playbooks principales (bootstrap, db-stack, db-secure, verify, cluster-addons, ddl-verify). Logs de ejecución completos. | `imgs/01-ansible-ping.png` → `imgs/07-cert-manager.png` |

### 11.2 Observabilidad

| Documento | Contenido | Capturas |
|---|---|---|
| [infra/observability/README.md](../infra/observability/README.md) — **sección 1** | Arquitectura de recolección de logs (Filebeat → Logstash → Elasticsearch → Kibana). Pipeline de Logstash con JSON parse, enriquecimiento de Kubernetes, índice diario `quetxal-YYYY.MM.dd`. Capturas de Discover y dashboards en Kibana. | `imgs/kibana-01-discover-overview.png`, `kibana-02-transactional-logs.png`, `kibana-03-audit-logs.png`, `kibana-04-data-views.png` |
| [infra/observability/README.md](../infra/observability/README.md) — **sección 2** | Modelo de series temporales y scraping activo. Endpoint `/metrics` por servicio (prom-client, prometheus_client, promhttp). Subcharts de Prometheus, Grafana, Alertmanager, node-exporter, kube-state-metrics. Reglas de alerta y dashboards provisionados. | `imgs/grafana-01-cluster-cpu.png` → `grafana-07-prometheus-targets.png` |
| [docs/observability/LOAD-TESTING.md](./observability/LOAD-TESTING.md) | Teoría de pruebas de carga distribuida con Locust. Perfil de usuario QuetxalUser, plan por defecto 100 usuarios / 3 min, artefactos HTML y CSV. | (provistas por Locust en runtime) |

### 11.3 Documentación operativa complementaria

| Documento | Contenido |
|---|---|
| [docs/DEPLOY.md](./DEPLOY.md) | Guía paso a paso para levantar la plataforma en 3 VMs y en GKE. |
| [docs/SECRETS.md](./SECRETS.md) | Inventario de secretos requeridos y cómo inyectarlos. |
| [docs/STORAGE.md](./STORAGE.md) | Configuración de GCS/MinIO para contenido multimedia. |
| [docs/flujo_y_bloques.md](./flujo_y_bloques.md) | Diagrama de bloques y flujo CI/CD. |
| [docs/diagramas/](./diagramas/) | Vistas arquitectónicas 4+1 (escenarios, procesos, lógica, desarrollo, física). |
| [docs/mockups/](./mockups/) | Mockups de interfaz del cliente React. |
