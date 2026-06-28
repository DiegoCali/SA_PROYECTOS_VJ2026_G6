# Aplicacion de SOLID en watch-party-service

El watch-party-service aplica los cinco principios SOLID a traves de una separacion clara de responsabilidades, abstracciones bien definidas e inyeccion de dependencias gestionada por NestJS.

---

## S - Single Responsibility Principle

Cada clase tiene una unica razon para cambiar. El servicio divide sus responsabilidades en modulos independientes con fronteras bien definidas.

### Archivos principales

- [`src/watch-party-service/src/watch-party/services/watch-party.service.ts`](../../src/watch-party-service/src/watch-party/services/watch-party.service.ts)
  - Unica responsabilidad: persistir y recuperar el estado de salas en Redis. Gestiona CRUD de salas y generacion de codigos unicos. No conoce eventos ni suscripciones.
- [`src/watch-party-service/src/watch-party/services/room-events.service.ts`](../../src/watch-party-service/src/watch-party/services/room-events.service.ts)
  - Unica responsabilidad: bus de eventos en memoria usando RxJS Subject. Expone `publish()` y `stream()`. No persiste ni valida nada.
- [`src/watch-party-service/src/watch-party/services/subscription-client.service.ts`](../../src/watch-party-service/src/watch-party/services/subscription-client.service.ts)
  - Unica responsabilidad: comunicarse con `subscription-service` via gRPC y exponer `isPremium()`. Encapsula el cliente gRPC y nada mas.
- [`src/watch-party-service/src/watch-party/controllers/watch-party.controller.ts`](../../src/watch-party-service/src/watch-party/controllers/watch-party.controller.ts)
  - Unica responsabilidad: recibir RPCs gRPC y delegar a los servicios correspondientes. No contiene logica de negocio.
- [`src/watch-party-service/src/common/metrics/metrics.controller.ts`](../../src/watch-party-service/src/common/metrics/metrics.controller.ts)
  - Unica responsabilidad: exponer el endpoint de metricas Prometheus.
- [`src/watch-party-service/src/health/health.controller.ts`](../../src/watch-party-service/src/health/health.controller.ts)
  - Unica responsabilidad: exponer el health check del servicio.

En la imagen se observa la declaracion de `WatchPartyService` y su constructor. La clase solo recibe `ConfigService` como dependencia — no hay ninguna referencia a eventos ni a suscripciones. Esto confirma que la unica razon de existir de esta clase es gestionar el estado de las salas en Redis; cualquier otra responsabilidad vive en una clase separada.

![Single Responsibility](img/image.png)

---

## O - Open/Closed Principle

El codigo esta abierto para extension pero cerrado para modificacion. Las abstracciones permiten agregar comportamiento nuevo sin tocar las clases existentes.

### Archivos principales

- [`src/watch-party-service/src/common/logger/nest-logger.ts`](../../src/watch-party-service/src/common/logger/nest-logger.ts)
  - `JsonNestLogger implements LoggerService`. Para cambiar el logger (Winston, Datadog, etc.) se crea una nueva clase que implementa `LoggerService`; `JsonNestLogger` no se modifica.
- [`src/watch-party-service/src/watch-party/services/room-events.service.ts`](../../src/watch-party-service/src/watch-party/services/room-events.service.ts)
  - El comentario en el codigo documenta explicitamente el principio: el Subject puede reemplazarse por Redis pub/sub si se escala a multiples replicas, sin cambiar la interfaz publica `publish()` / `stream()`.
- [`src/watch-party-service/src/watch-party/watch-party.module.ts`](../../src/watch-party-service/src/watch-party/watch-party.module.ts)
  - `ClientsModule.registerAsync` permite cambiar el transporte (gRPC, NATS, TCP) sin modificar los servicios consumidores; solo cambia la factory de configuracion.

### Ejemplo de extension futura

Para agregar un logger de Winston basta crear `WinstonNestLogger implements LoggerService` y pasarlo en `main.ts`. Ningun servicio existente cambia.

En la imagen se ve `JsonNestLogger implements LoggerService`. La clase esta cerrada para modificacion: su codigo interno no necesita tocarse para cambiar el comportamiento del logger. Esta abierta para extension porque NestJS acepta cualquier objeto que implemente `LoggerService` — si en el futuro se quisiera usar Winston o Datadog, bastaria con crear una nueva clase que implemente esa misma interfaz y pasarla en `main.ts`.

![Open Closed](img/image-1.png)

---

## L - Liskov Substitution Principle

Las implementaciones concretas pueden sustituirse por cualquier otra que cumpla el mismo contrato de interfaz sin romper el sistema.

### Archivos principales

- [`src/watch-party-service/src/main.ts`](../../src/watch-party-service/src/main.ts)
  - `app.useLogger(new JsonNestLogger())` — NestJS depende de `LoggerService` (interfaz). `JsonNestLogger` puede ser sustituida por `ConsoleLogger`, `WinstonLogger` u otra implementacion sin que el framework cambie.
- [`src/watch-party-service/src/watch-party/services/subscription-client.service.ts`](../../src/watch-party-service/src/watch-party/services/subscription-client.service.ts)
  - La interfaz local `SubscriptionServiceGrpc` define el contrato. El cliente gRPC concreto es sustituible por cualquier objeto que honre esa firma.
- [`src/watch-party-service/src/watch-party/entities/types.ts`](../../src/watch-party-service/src/watch-party/entities/types.ts)
  - `RoomEventsService` trabaja con la abstraccion `RoomEvent`. Cualquier objeto que cumpla la interfaz puede fluir por el bus sin romper a los consumidores del stream.

### Por que cumple L

- `JsonNestLogger` puede sustituirse por el `ConsoleLogger` nativo de NestJS sin cambiar una sola linea de los servicios.
- El cliente gRPC de subscription puede reemplazarse por un mock en tests sin modificar `SubscriptionClientService`.
- Cualquier objeto `RoomEvent` valido puede publicarse en el bus; los suscriptores no distinguen el origen.

En la imagen se ve la interfaz local `SubscriptionServiceGrpc` definida dentro del propio servicio. Esta interfaz actua como contrato: `SubscriptionClientService` no depende del cliente gRPC concreto, sino de cualquier objeto que cumpla esa firma. En pruebas unitarias se puede sustituir el cliente real por un mock que implemente la misma interfaz sin romper nada — eso es exactamente lo que exige el principio de sustitucion de Liskov.

![Liskov Substitution](img/image-2.png)

---

## I - Interface Segregation Principle

Las interfaces son pequeñas y especificas. Ningun cliente depende de metodos que no necesita.

### Archivos principales

- [`src/watch-party-service/src/watch-party/services/subscription-client.service.ts`](../../src/watch-party-service/src/watch-party/services/subscription-client.service.ts)
  - En lugar de importar el contrato completo del `SubscriptionService` con todos sus RPCs, se define una interfaz local minima con solo el metodo necesario: `getSubscriptionDetail`.
- [`src/watch-party-service/src/watch-party/entities/types.ts`](../../src/watch-party-service/src/watch-party/entities/types.ts)
  - Tres interfaces separadas en lugar de una mega-interfaz: `PlaybackState`, `Room` y `RoomEvent`. Cada clase consume solo la interfaz que necesita.

### Interfaces definidas

- `PlaybackState` — 3 campos: solo estado de reproduccion (isPlaying, currentTimeSec, serverTimeMs).
- `Room` — 4 campos: estado de la sala, compone `PlaybackState`.
- `RoomEvent` — 5 campos (2 opcionales): evento del bus, compone `PlaybackState` opcionalmente.

### Por que cumple I

- Una clase que solo necesita `PlaybackState` no carga con los campos de `Room` ni de `RoomEvent`.
- `SubscriptionClientService` no conoce los otros RPCs del subscription-service (planes, historial de pagos, etc.).
- `MetricsController` y `HealthController` no comparten interfaz; cada uno expone solo lo que le corresponde.

En la imagen se ven las tres interfaces y el tipo del servicio: `PlaybackState`, `Room`, `RoomEventType` y `RoomEvent`. Cada una es pequena y especifica. Una clase que solo necesita el estado de reproduccion importa unicamente `PlaybackState`; no se ve obligada a cargar con los campos de `Room` ni de `RoomEvent`. Esto evita que los clientes dependan de contratos mas grandes de lo necesario, que es exactamente lo que prohibe el principio de segregacion de interfaces.

![Interface Segregation](img/image-3.png)

---

## D - Dependency Inversion Principle

Los modulos de alto nivel dependen de abstracciones, no de concreciones. Las dependencias se inyectan desde el exterior; ningun servicio instancia sus colaboradores directamente.

### Archivos principales

- [`src/watch-party-service/src/watch-party/services/watch-party.service.ts`](../../src/watch-party-service/src/watch-party/services/watch-party.service.ts)
  - Recibe `ConfigService` por inyeccion de NestJS. No instancia Redis en el constructor; lo hace en `onModuleInit` usando los valores de la abstraccion `ConfigService`.
- [`src/watch-party-service/src/watch-party/services/subscription-client.service.ts`](../../src/watch-party-service/src/watch-party/services/subscription-client.service.ts)
  - `@Inject('SUBSCRIPTION_SERVICE')` usa un token abstracto. El servicio no sabe como se creo el cliente gRPC (host, puerto, proto); solo depende del token.
- [`src/watch-party-service/src/watch-party/controllers/watch-party.controller.ts`](../../src/watch-party-service/src/watch-party/controllers/watch-party.controller.ts)
  - Inyeccion por constructor de los tres servicios. El controller no instancia ninguno de sus colaboradores.
- [`src/watch-party-service/src/watch-party/watch-party.module.ts`](../../src/watch-party-service/src/watch-party/watch-party.module.ts)
  - `ClientsModule.registerAsync` ensambla la dependencia concreta. Los consumidores dependen solo del token `'SUBSCRIPTION_SERVICE'`.

### Flujo de inversion de dependencias

```text
WatchPartyController
   depende de (via constructor DI)
WatchPartyService / RoomEventsService / SubscriptionClientService
   dependen de abstracciones
ConfigService / @Inject('SUBSCRIPTION_SERVICE') (ClientGrpc)
   no directamente de
cliente Redis concreto / direccion IP:puerto del gRPC
```

En la imagen se ve el constructor de `WatchPartyController` recibiendo sus tres colaboradores (`WatchPartyService`, `RoomEventsService`, `SubscriptionClientService`) inyectados por NestJS. El controller no instancia ninguno de ellos con `new`; depende de las abstracciones que representan, no de sus implementaciones concretas. El mismo patron se repite en `SubscriptionClientService` con `@Inject('SUBSCRIPTION_SERVICE')`, donde el token abstracto desacopla al servicio de la configuracion real del cliente gRPC.

![Dependency Inversion](img/image-4.png)

---

## Resumen rapido

| Principio | Archivo principal |
|---|---|
| **S** | `watch-party.service.ts`, `room-events.service.ts`, `subscription-client.service.ts` |
| **O** | `nest-logger.ts`, `room-events.service.ts` |
| **L** | `main.ts`, `subscription-client.service.ts` |
| **I** | `subscription-client.service.ts` (interfaz local), `entities/types.ts` |
| **D** | `subscription-client.service.ts` (`@Inject`), `watch-party.controller.ts` (constructor) |

---

## Conclusion

El watch-party-service aplica SOLID de forma practica y verificable en el codigo fuente:

- Cada servicio tiene una responsabilidad unica y no invade la del vecino.
- El logger y el bus de eventos son extensibles sin modificar las clases existentes.
- Las implementaciones concretas (logger, cliente gRPC) son sustituibles por cualquier clase que cumpla el contrato de interfaz.
- Las interfaces son pequeñas: ninguna clase depende de metodos que no usa.
- Las dependencias se ensamblan en el modulo de NestJS y se inyectan por constructor, manteniendo los servicios desacoplados de sus concreciones y testeables de forma aislada.
