# Base de datos normalizada

## 1. Contexto del sistema

Quetxal TV es una plataforma de streaming con usuarios, perfiles, catálogo, suscripciones, calificaciones, historial de reproducción y notificaciones. Este documento propone una base relacional normalizada para el sistema completo.

## 2. Entidades base encontradas

### Usuario

* Descripción: Representa una cuenta registrada en la plataforma.
* Atributos:
  * id
  * nombre
  * correo
  * contrasena_hash
  * estado
  * create_at
  * update_at
* Justificación: Se identifica por el módulo `auth-service`, el contrato `auth.proto` y el alcance de registro e inicio de sesión.

### Sesión de usuario

* Descripción: Representa una sesión activa o cerrada asociada a un usuario.
* Atributos:
  * id
  * usuario_id
  * hash_token
  * expires_on
  * revocado_en
  * create_at
* Justificación: El proyecto menciona JWT, cookies de sesión seguras y validación de identidad desde el API Gateway hacia `auth-service`.

### Perfil

* Descripción: Representa un perfil dentro de una cuenta de usuario.
* Atributos:
  * id
  * usuario_id
  * nombre_visible
  * url_avatar
  * nivel_madurez
  * create_at
* Justificación: `proyecto.md` indica que una cuenta puede tener hasta 5 perfiles y que cada perfil mantiene preferencias e historial independiente.

### Plan

* Descripción: Representa un plan de suscripción disponible.
* Atributos:
  * id
  * nombre
  * descripcion
  * precio_monto
  * codigo_moneda
  * max_perfiles
  * calidad_video
  * activo
* Justificación: Se identifica por el módulo `subscription-service` y la gestión de planes Básico, Estándar y Premium.

### Suscripción

* Descripción: Representa el plan contratado por un usuario.
* Atributos:
  * id
  * usuario_id
  * plan_id
  * estado
  * iniciado_en
  * finalizado_en
  * proximo_cobro_en
* Justificación: El alcance incluye seleccionar, modificar y cancelar la suscripción actual.

### Pago de suscripción

* Descripción: Representa un cobro realizado por una suscripción.
* Atributos:
  * id
  * suscripcion_id
  * monto
  * codigo_moneda
  * tipo_cambio
  * pagado_en
  * estado
* Justificación: El sistema debe mostrar precios en moneda local con `fx-service` y enviar recibos de compra por correo.

### Contenido

* Descripción: Representa una película o serie dentro del catálogo.
* Atributos:
  * id
  * titulo
  * sinopsis
  * tipo_contenido
  * anio_estreno
  * duracion_minutos
  * clasificacion_edad
  * url_poster
  * estado
* Justificación: Se identifica por `catalog-service`, búsqueda de títulos, vista de detalle y reproducción de contenido.

### Temporada

* Descripción: Agrupa episodios pertenecientes a una serie.
* Atributos:
  * id
  * contenido_id
  * numero_temporada
  * titulo
  * anio_estreno
* Justificación: El historial de series requiere guardar temporada, capítulo y minuto exacto.

### Episodio

* Descripción: Representa un capítulo de una temporada.
* Atributos:
  * id
  * temporada_id
  * numero_episodio
  * titulo
  * sinopsis
  * duracion_minutos
* Justificación: El módulo de historial debe poder reanudar series por capítulo y tiempo.

### Género

* Descripción: Clasifica el contenido para búsqueda y filtros.
* Atributos:
  * id
  * nombre
* Justificación: `proyecto.md` menciona búsqueda y filtrado por géneros.

### Persona

* Descripción: Representa una persona que participa en el reparto o ficha técnica.
* Atributos:
  * id
  * nombre_completo
  * biografia
* Justificación: La vista detallada de películas o series debe incluir actores y reparto.

### Reparto de contenido

* Descripción: Relaciona contenidos con personas y su rol.
* Atributos:
  * contenido_id
  * persona_id
  * rol_nombre
  * personaje_nombre
* Justificación: Un contenido puede tener varios actores y una persona puede participar en varios contenidos.

### Calificación

* Descripción: Representa la opinión de un perfil sobre un contenido.
* Atributos:
  * id
  * perfil_id
  * contenido_id
  * tipo_calificacion
  * estrellas
  * recomendado
  * create_at
* Justificación: `rating-service` y el alcance indican calificación por estrellas o recomendado con pulgar arriba/abajo.

### Historial de reproducción

* Descripción: Guarda el punto donde un perfil dejó de ver una película o episodio.
* Atributos:
  * id
  * perfil_id
  * contenido_id
  * episodio_id
  * progreso_segundos
  * completado
  * ultima_reproduccion_en
* Justificación: `history-service` y `docs/6-reproducciones/README.md` documentan reproducir, consultar progreso, guardar progreso y mostrar "Seguir viendo".

### Notificación por correo

* Descripción: Registra correos enviados o pendientes.
* Atributos:
  * id
  * usuario_id
  * tipo_notificacion
  * correo_destino
  * asunto
  * estado
  * enviado_en
* Justificación: `notification-service` y el alcance mencionan confirmación de registro, recibos de compra y alertas de nuevas publicaciones.

### Tipo de cambio

* Descripción: Información usada para convertir precios entre monedas.
* Atributos:
  * moneda_origen
  * moneda_destino
  * tasa
  * consultado_en
* Justificación: `fx-service` consulta tasas y usa Redis como caché. No se propone como tabla principal porque en esta etapa basta con guardar el tipo de cambio aplicado en los pagos.

## 3. Modelo inicial no normalizado

Al inicio se podría pensar en guardar todo junto: usuario, perfiles, plan, pagos, contenido visto, géneros, actores, calificación e historial. Algo así:

| usuario | perfiles | plan | contenido | géneros | reparto | calificación | progreso |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Ana / ana@example.com | Ana, Kids | Premium | Serie A | Drama, Ciencia ficción | Actor 1, Actor 2 | 5 estrellas | Perfil Kids, T1, E2, minuto 10 |

El problema es que este diseño repite información y guarda listas dentro de una misma columna. También mezcla datos que no pertenecen al mismo nivel: una cuenta no es lo mismo que un perfil, y una serie no es lo mismo que un episodio.

## 4. Primera Forma Normal — 1FN

Para cumplir 1FN se separan los datos que venían como listas o grupos repetidos. Cada campo debe guardar un solo valor y cada fila debe representar una sola cosa.

Después de este paso, los datos quedan separados en tablas como usuarios, perfiles, planes, pagos, contenidos, géneros, reparto, calificaciones, historial y notificaciones.

| Grupo separado | Tablas resultantes |
| --- | --- |
| Cuenta y acceso | `usuarios`, `sesiones_usuario`, `perfiles` |
| Suscripciones | `planes`, `suscripciones`, `pagos_suscripcion` |
| Catálogo | `contenidos`, `temporadas`, `episodios` |
| Clasificación y reparto | `generos`, `contenido_generos`, `personas`, `reparto_contenido` |
| Actividad del usuario | `calificaciones`, `historial_reproduccion`, `notificaciones_correo` |

## 5. Segunda Forma Normal — 2FN

En 2FN se busca que cada dato dependa de la tabla correcta. Por ejemplo, el precio del plan no debe guardarse dentro de cada usuario, y el nombre de un actor no debe repetirse dentro de cada película.

Por eso:

* Los datos de usuario se quedan en `usuarios`.
* Los datos del plan se quedan en `planes`.
* Los datos del contenido se quedan en `contenidos`.
* Las relaciones muchos a muchos se manejan con tablas intermedias como `contenido_generos` y `reparto_contenido`.
* El historial y las calificaciones apuntan al perfil, porque el proyecto indica que cada perfil tiene actividad independiente.

## 6. Tercera Forma Normal — 3FN

En 3FN se dejan los datos en la tabla a la que realmente pertenecen.

| Decisión | Motivo |
| --- | --- |
| `suscripciones` guarda `plan_id`, no el nombre del plan | El nombre y precio viven en `planes`. |
| `calificaciones` no guarda el porcentaje global | Ese porcentaje se puede calcular con las calificaciones. |
| `historial_reproduccion` no guarda título ni temporada en texto | Esa información ya está en catálogo, temporadas y episodios. |
| No se crea tabla de monedas | Basta con `codigo_moneda` y `fx-service`. |
| No se crea tabla de plantillas de correo | Solo se registran notificaciones. |

## 7. Modelo final propuesto

### usuarios

| Campo | Rol | Descripción |
| --- | --- | --- |
| `id` | PK | Identificador del usuario. |
| `nombre` | Campo | Nombre del usuario. |
| `correo` | Único | Correo de acceso. |
| `contrasena_hash` | Campo | Contraseña cifrada. |
| `estado` | Campo | Estado de la cuenta. |
| `create_at`, `update_at` | Campo | Fechas de control. |

### sesiones_usuario

| Campo | Rol | Descripción |
| --- | --- | --- |
| `id` | PK | Identificador de sesión. |
| `usuario_id` | FK | Usuario dueño de la sesión. |
| `hash_token` | Campo | Token guardado como hash. |
| `expires_on` | Campo | Fecha de expiración. |
| `revocado_en` | Campo | Fecha de cierre o revocación. |
| `create_at` | Campo | Fecha de creación. |

### perfiles

| Campo | Rol | Descripción |
| --- | --- | --- |
| `id` | PK | Identificador del perfil. |
| `usuario_id` | FK | Usuario dueño del perfil. |
| `nombre_visible` | Campo | Nombre visible. |
| `url_avatar` | Campo | Imagen del perfil. |
| `nivel_madurez` | Campo | Nivel de contenido permitido. |
| `create_at` | Campo | Fecha de creación. |

### planes

| Campo | Rol | Descripción |
| --- | --- | --- |
| `id` | PK | Identificador del plan. |
| `nombre` | Campo | Nombre del plan. |
| `descripcion` | Campo | Descripción breve. |
| `precio_monto` | Campo | Precio base. |
| `codigo_moneda` | Campo | Moneda del precio. |
| `max_perfiles` | Campo | Perfiles permitidos. |
| `calidad_video` | Campo | Calidad incluida. |
| `activo` | Campo | Indica si se puede contratar. |

### suscripciones

| Campo | Rol | Descripción |
| --- | --- | --- |
| `id` | PK | Identificador de suscripción. |
| `usuario_id` | FK | Usuario suscrito. |
| `plan_id` | FK | Plan contratado. |
| `estado` | Campo | Estado de la suscripción. |
| `iniciado_en` | Campo | Fecha de inicio. |
| `finalizado_en` | Campo | Fecha de finalización. |
| `proximo_cobro_en` | Campo | Próximo cobro. |

### pagos_suscripcion

| Campo | Rol | Descripción |
| --- | --- | --- |
| `id` | PK | Identificador del pago. |
| `suscripcion_id` | FK | Suscripción pagada. |
| `monto` | Campo | Monto cobrado. |
| `codigo_moneda` | Campo | Moneda usada. |
| `tipo_cambio` | Campo | Tipo de cambio aplicado. |
| `pagado_en` | Campo | Fecha de pago. |
| `estado` | Campo | Estado del pago. |

### contenidos

| Campo | Rol | Descripción |
| --- | --- | --- |
| `id` | PK | Identificador del contenido. |
| `titulo` | Campo | Título. |
| `sinopsis` | Campo | Resumen. |
| `tipo_contenido` | Campo | Película o serie. |
| `anio_estreno` | Campo | Año de estreno. |
| `duracion_minutos` | Campo | Duración si aplica. |
| `clasificacion_edad` | Campo | Clasificación por edad. |
| `url_poster` | Campo | Imagen del contenido. |
| `estado` | Campo | Estado en catálogo. |

### temporadas

| Campo | Rol | Descripción |
| --- | --- | --- |
| `id` | PK | Identificador de temporada. |
| `contenido_id` | FK | Serie a la que pertenece. |
| `numero_temporada` | Campo | Número de temporada. |
| `titulo` | Campo | Título de temporada. |
| `anio_estreno` | Campo | Año de estreno. |

### episodios

| Campo | Rol | Descripción |
| --- | --- | --- |
| `id` | PK | Identificador del episodio. |
| `temporada_id` | FK | Temporada a la que pertenece. |
| `numero_episodio` | Campo | Número de episodio. |
| `titulo` | Campo | Título. |
| `sinopsis` | Campo | Resumen. |
| `duracion_minutos` | Campo | Duración. |

### generos

| Campo | Rol | Descripción |
| --- | --- | --- |
| `id` | PK | Identificador del género. |
| `nombre` | Campo | Nombre del género. |

### contenido_generos

| Campo | Rol | Descripción |
| --- | --- | --- |
| `contenido_id` | PK/FK | Contenido relacionado. |
| `genero_id` | PK/FK | Género relacionado. |

### personas

| Campo | Rol | Descripción |
| --- | --- | --- |
| `id` | PK | Identificador de la persona. |
| `nombre_completo` | Campo | Nombre completo. |
| `biografia` | Campo | Información breve. |

### reparto_contenido

| Campo | Rol | Descripción |
| --- | --- | --- |
| `contenido_id` | PK/FK | Contenido relacionado. |
| `persona_id` | PK/FK | Persona relacionada. |
| `rol_nombre` | PK | Rol dentro del contenido. |
| `personaje_nombre` | Campo | Personaje interpretado, si aplica. |

### calificaciones

| Campo | Rol | Descripción |
| --- | --- | --- |
| `id` | PK | Identificador de calificación. |
| `perfil_id` | FK | Perfil que calificó. |
| `contenido_id` | FK | Contenido calificado. |
| `tipo_calificacion` | Campo | Tipo de calificación. |
| `estrellas` | Campo | Valor por estrellas. |
| `recomendado` | Campo | Pulgar arriba o abajo. |
| `create_at`, `update_at` | Campo | Fechas de control. |

### historial_reproduccion

| Campo | Rol | Descripción |
| --- | --- | --- |
| `id` | PK | Identificador del historial. |
| `perfil_id` | FK | Perfil que vio el contenido. |
| `contenido_id` | FK | Película o serie. |
| `episodio_id` | FK | Episodio, si es serie. |
| `progreso_segundos` | Campo | Segundo donde quedó. |
| `completado` | Campo | Indica si terminó. |
| `ultima_reproduccion_en` | Campo | Última reproducción. |
| `create_at`, `update_at` | Campo | Fechas de control. |

### notificaciones_correo

| Campo | Rol | Descripción |
| --- | --- | --- |
| `id` | PK | Identificador de notificación. |
| `usuario_id` | FK | Usuario destinatario. |
| `tipo_notificacion` | Campo | Tipo de correo. |
| `correo_destino` | Campo | Correo destino. |
| `asunto` | Campo | Asunto. |
| `estado` | Campo | Estado del envío. |
| `enviado_en` | Campo | Fecha de envío. |
| `create_at` | Campo | Fecha de creación. |

## 8. Relaciones principales

Las relaciones más importantes del modelo son:

| Relación | Tipo | Descripción |
| --- | --- | --- |
| `usuarios` a `perfiles` | 1:N | Una cuenta puede tener varios perfiles. |
| `usuarios` a `suscripciones` | 1:N | Un usuario puede tener una o varias suscripciones en el tiempo. |
| `planes` a `suscripciones` | 1:N | Un plan puede ser contratado por muchos usuarios. |
| `suscripciones` a `pagos_suscripcion` | 1:N | Una suscripción puede generar varios pagos. |
| `contenidos` a `temporadas` | 1:N | Una serie puede tener varias temporadas. |
| `temporadas` a `episodios` | 1:N | Una temporada puede tener varios episodios. |
| `contenidos` a `generos` | N:M | Un contenido puede tener varios géneros. |
| `contenidos` a `personas` | N:M | Un contenido puede tener varias personas en su reparto. |
| `perfiles` a `calificaciones` | 1:N | Un perfil puede calificar muchos contenidos. |
| `perfiles` a `historial_reproduccion` | 1:N | Cada perfil maneja su propio historial. |
| `usuarios` a `notificaciones_correo` | 1:N | Un usuario puede recibir varias notificaciones. |

## 9. Diagrama ER en Mermaid

```mermaid
erDiagram
    usuarios ||--o{ sesiones_usuario : tiene
    usuarios ||--o{ perfiles : tiene
    usuarios ||--o{ suscripciones : tiene
    usuarios ||--o{ notificaciones_correo : recibe

    planes ||--o{ suscripciones : usado_en
    suscripciones ||--o{ pagos_suscripcion : genera

    contenidos ||--o{ temporadas : tiene
    temporadas ||--o{ episodios : tiene

    contenidos ||--o{ contenido_generos : clasificado_como
    generos ||--o{ contenido_generos : clasifica

    contenidos ||--o{ reparto_contenido : incluye
    personas ||--o{ reparto_contenido : participa_en

    perfiles ||--o{ calificaciones : crea
    contenidos ||--o{ calificaciones : recibe

    perfiles ||--o{ historial_reproduccion : tiene
    contenidos ||--o{ historial_reproduccion : visto_en
    episodios ||--o{ historial_reproduccion : reanuda_en

    usuarios {
        uuid id PK
        varchar nombre
        varchar correo UK
        varchar contrasena_hash
        varchar estado
        timestamp create_at
        timestamp update_at
    }

    sesiones_usuario {
        uuid id PK
        uuid usuario_id FK
        varchar hash_token
        timestamp expires_on
        timestamp revocado_en
        timestamp create_at
    }

    perfiles {
        uuid id PK
        uuid usuario_id FK
        varchar nombre_visible
        varchar url_avatar
        varchar nivel_madurez
        timestamp create_at
    }

    planes {
        uuid id PK
        varchar nombre
        text descripcion
        numeric precio_monto
        char codigo_moneda
        integer max_perfiles
        varchar calidad_video
        boolean activo
    }

    suscripciones {
        uuid id PK
        uuid usuario_id FK
        uuid plan_id FK
        varchar estado
        timestamp iniciado_en
        timestamp finalizado_en
        timestamp proximo_cobro_en
    }

    pagos_suscripcion {
        uuid id PK
        uuid suscripcion_id FK
        numeric monto
        char codigo_moneda
        numeric tipo_cambio
        timestamp pagado_en
        varchar estado
    }

    contenidos {
        uuid id PK
        varchar titulo
        text sinopsis
        varchar tipo_contenido
        integer anio_estreno
        integer duracion_minutos
        varchar clasificacion_edad
        varchar url_poster
        varchar estado
    }

    temporadas {
        uuid id PK
        uuid contenido_id FK
        integer numero_temporada
        varchar titulo
        integer anio_estreno
    }

    episodios {
        uuid id PK
        uuid temporada_id FK
        integer numero_episodio
        varchar titulo
        text sinopsis
        integer duracion_minutos
    }

    generos {
        uuid id PK
        varchar nombre
    }

    contenido_generos {
        uuid contenido_id PK,FK
        uuid genero_id PK,FK
    }

    personas {
        uuid id PK
        varchar nombre_completo
        text biografia
    }

    reparto_contenido {
        uuid contenido_id PK,FK
        uuid persona_id PK,FK
        varchar rol_nombre PK
        varchar personaje_nombre
    }

    calificaciones {
        uuid id PK
        uuid perfil_id FK
        uuid contenido_id FK
        varchar tipo_calificacion
        integer estrellas
        boolean recomendado
        timestamp create_at
        timestamp update_at
    }

    historial_reproduccion {
        uuid id PK
        uuid perfil_id FK
        uuid contenido_id FK
        uuid episodio_id FK
        integer progreso_segundos
        boolean completado
        timestamp ultima_reproduccion_en
    }

    notificaciones_correo {
        uuid id PK
        uuid usuario_id FK
        varchar tipo_notificacion
        varchar correo_destino
        varchar asunto
        varchar estado
        timestamp enviado_en
    }
```
