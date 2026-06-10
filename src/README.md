# ARQUITECTURA SOLID - QuetxalTV Microservices

Este documento explica cómo se aplicaron los **5 Principios SOLID** en la arquitectura de microservicios del proyecto QuetxalTV.

---

## S - Single Responsibility Principle (SRP)

> Cada clase/módulo debe tener una **única razón para cambiar**.

**División por microservicios:**
Cada servicio tiene una responsabilidad única y bien definida:

| Microservicio | Responsabilidad Única |
|---|---|
| [`auth-service/`](auth-service/) | Gestión de usuarios, sesiones, perfiles y autenticación |
| [`notification-service/`](notification-service/) | Envío y tracking de notificaciones por correo |
| [`catalog-service/`](catalog-service/) | Catálogo de películas y series |
| [`subscription-service/`](subscription-service/) | Planes de suscripción y pagos |
| [`history-service/`](history-service/) | Historial de reproducciones |
| [`rating-service/`](rating-service/) | Calificaciones de contenido |
| [`fx-service/`](fx-service/) | Conversión de divisas |
| [`api-gateway/`](api-gateway/) | Punto de entrada único y enrutamiento |

**Dentro de cada servicio** la responsabilidad se descompone aún más. Ejemplo en `notification-service`:

| Clase | Archivo | Responsabilidad |
|---|---|---|
| `NotificationService` | [`notification.service.ts`](notification-service/src/notification/services/notification.service.ts) | Orquestar el envío de notificaciones |
| `NotificationTemplateService` | [`notification-template.service.ts`](notification-service/src/notification/services/notification-template.service.ts) | Construir plantillas HTML/text de correos |
| `NotificationValidationService` | [`notification-validation.service.ts`](notification-service/src/notification/services/notification-validation.service.ts) | Validar y normalizar datos de entrada |
| `NotificationWorkflowService` | [`notification-workflow.service.ts`](notification-service/src/notification/services/notification-workflow.service.ts) | Gestionar el workflow de envío + persistencia |
| `NotificationRepository` | [`notification.repository.ts`](notification-service/src/notification/repositories/notification.repository.ts) | Acceso a datos de notificaciones |

[`notification-service/src/notification/services/notification.service.ts`](notification-service/src/notification/services/notification.service.ts)
```typescript
// Solo orquesta, no construye templates ni valida
@Injectable()
export class NotificationService {
  constructor(
    private readonly workflow: NotificationWorkflowService,
    private readonly templates: NotificationTemplateService,
    private readonly validation: NotificationValidationService,
  ) {}

  async sendRegistrationConfirmation(request: RegistrationConfirmationRequest) {
    return this.workflow.sendSingle({
      request,
      type: REGISTRATION_CONFIRMATION,
      normalize: (input) => this.validation.normalizeRecipient(input),
      validate: (recipient) => this.validation.validateRecipient(recipient),
      buildContent: (recipient) => this.templates.buildRegistrationEmail(recipient.name),
    });
  }
}
```
![alt text](img/image.png)
---

## O - Open/Closed Principle (OCP)

> Las entidades deben estar **abiertas para extensión, cerradas para modificación**.

**Sistema de tipos (interfaces):**
Los tipos están definidos en `entities/types.ts` como interfaces. Se pueden extender agregando nuevos campos sin modificar las existentes:

[`notification-service/src/notification/entities/types.ts`](notification-service/src/notification/entities/types.ts)
```typescript
// Interfaz base, extensible
export interface NotificationRecipient {
  userId: string;
  email: string;
  name: string;
}

// Se extiende sin modificar la interfaz base
export interface PurchaseReceiptRequest extends NotificationRecipient {
  planName: string;
  currency: string;
  paymentId: string;
  amountPaid: number;
}
```

**Inyección de dependencias (NestJS DI):**
El sistema de módulos de NestJS permite extender funcionalidad agregando nuevos providers sin modificar los existentes:

[`notification-service/src/notification/notification.module.ts`](notification-service/src/notification/notification.module.ts)
```typescript
// Agregar un nuevo servicio no requiere modificar NotificationService
@Module({
  imports: [...],
  controllers: [NotificationController],
  providers: [
    NotificationService,          // Existente
    NotificationTemplateService,   // Existente
    NewService,                    // Nuevo: solo se agrega, no se modifica
  ],
})
```

**gRPC como contrato extensible:**
Los `.proto` files permiten agregar nuevos RPCs sin romper clientes existentes. El servidor maneja métodos conocidos e ignora los nuevos.

---
![alt text](img/image2.png)
## L - Liskov Substitution Principle (LSP)

> Los subtipos deben poder reemplazar a sus tipos base sin alterar el comportamiento correcto.

**Clases abstractas vía interfaces de gRPC:**
Los clientes gRPC usan interfaces que garantizan sustituibilidad. Cualquier implementación que cumpla el contrato gRPC puede reemplazar la original:

[`auth-service/src/auth/services/notification-client.service.ts`](auth-service/src/auth/services/notification-client.service.ts)
```typescript
// Abstracción del cliente gRPC
interface NotificationGrpc {
  sendRegistrationConfirmation(request: {
    userId: string;
    email: string;
    name: string;
  }): Observable<{ success: boolean; notificationId: string; errorMessage: string }>;
}

@Injectable()
export class NotificationClientService implements OnModuleInit {
  private notificationGrpc?: NotificationGrpc;

  // La misma interfaz funciona para cualquier implementación del servidor
  async sendRegistrationConfirmation(userId: string, email: string, name: string) {
    await firstValueFrom(
      this.notificationGrpc.sendRegistrationConfirmation({ userId, email, name }),
    );
  }
}
```

**Módulos independientes pero intercambiables:**
Cada microservicio expone el mismo contrato gRPC. Si se reemplaza un servicio (ej: `history-service` escrito en Go vs TypeScript), el contrato `.proto` garantiza que los clientes no se ven afectados:

[`protobufs/auth.proto`](protobufs/auth.proto) — Mismo contrato sin importar el lenguaje del servidor
```
service AuthService {
  rpc RegisterUser(RegisterUserRequest) returns (RegisterUserResponse);
  rpc Login(LoginRequest) returns (LoginResponse);
  rpc ValidateToken(ValidateTokenRequest) returns (ValidateTokenResponse);
}
```

---
![alt text](img/image3.png)

## I - Interface Segregation Principle (ISP)

> Los clientes no deben depender de interfaces que no usan. Varias interfaces específicas son mejores que una interfaz general.

**Microservicios como interfaces segregadas:**
Cada servicio expone solo los métodos que su dominio necesita. Un cliente nunca carga métodos que no usará:

[`protobufs/`](protobufs/) — Cada proto define solo los métodos de su dominio:
```
auth.proto         → RegisterUser, Login, ValidateToken, etc.
notification.proto → SendRegistrationConfirmation, SendPurchaseReceipt, SendNewContentAlert
catalog.proto      → SearchContent, GetContentDetails, etc.
```

**Servicios internos con interfaces mínimas:**
Los clientes gRPC dentro de los servicios solo exponen los métodos que necesitan:

[`auth-service/src/auth/services/notification-client.service.ts`](auth-service/src/auth/services/notification-client.service.ts) — Solo expone `sendRegistrationConfirmation`
```typescript
interface NotificationGrpc {
  sendRegistrationConfirmation(request: {...}): Observable<...>;
}
```

[`notification-service/src/notification/services/auth-client.service.ts`](notification-service/src/notification/services/auth-client.service.ts) — Solo expone `getUser`
```typescript
interface AuthGrpc {
  getUser(request: { userId: string }): Observable<...>;
}
```

[`auth-service/src/auth/services/subscription-client.service.ts`](auth-service/src/auth/services/subscription-client.service.ts) — Solo expone `ensureAccountSubscription` y `getAccountSubscriptionStatus`
```typescript
interface SubscriptionGrpc {
  ensureAccountSubscription(request: { userId: string }): Observable<{ success: boolean }>;
  getAccountSubscriptionStatus(request: { userId: string }): Observable<{ active: boolean; maxProfiles: number }>;
}
```

**Clases de servicio especializadas:**
En vez de un solo `NotificationService` monolítico, se segregó en interfaces especializadas:

| Servicio | Archivo | Métodos expuestos |
|---|---|---|
| `NotificationTemplateService` | [`notification-template.service.ts`](notification-service/src/notification/services/notification-template.service.ts) | `buildRegistrationEmail()`, `buildPurchaseReceiptEmail()`, `buildNewContentAlertEmail()` |
| `NotificationValidationService` | [`notification-validation.service.ts`](notification-service/src/notification/services/notification-validation.service.ts) | `normalizeRecipient()`, `validateRecipient()`, `normalizePurchaseReceipt()`, `validatePurchaseReceipt()` |
| `NotificationWorkflowService` | [`notification-workflow.service.ts`](notification-service/src/notification/services/notification-workflow.service.ts) | `sendSingle()`, `sendBulk()`, `recordFailure()` |
| `NotificationRepository` | [`notification.repository.ts`](notification-service/src/notification/repositories/notification.repository.ts) | `createAttempt()`, `markSent()`, `markFailed()` |

---
![alt text](img/image-copy.png)

## D - Dependency Inversion Principle (DIP)

> Los módulos de alto nivel no deben depender de módulos de bajo nivel. Ambos deben depender de abstracciones. Las abstracciones no deben depender de detalles; los detalles deben depender de abstracciones.

**Inversión de dependencias vía DI de NestJS:**
Todos los módulos de alto nivel (`NotificationService`, `AuthService`) dependen de abstracciones inyectadas, NO de implementaciones concretas:

[`notification-service/src/notification/services/notification.service.ts`](notification-service/src/notification/services/notification.service.ts) (alto nivel) depende de abstracciones (bajo nivel)
```typescript
@Injectable()
export class NotificationService {
  constructor(
    private readonly workflow: NotificationWorkflowService,    // Abstracción
    private readonly templates: NotificationTemplateService,   // Abstracción
    private readonly validation: NotificationValidationService, // Abstracción
    private readonly authClient: AuthClientService,            // Abstracción
  ) {}
}
```

**DatabaseService como abstracción:**
El acceso a datos depende de `DatabaseService`, no de `pg.Pool` directamente. Si se cambia PostgreSQL por otra base de datos, solo se modifica `DatabaseService`:

[`auth-service/src/auth/services/database.service.ts`](auth-service/src/auth/services/database.service.ts) — Abstracción sobre `pg.Pool`
```typescript
@Injectable()
export class DatabaseService {
  private readonly pool: Pool;

  query<T>(text: string, params: unknown[] = []): Promise<QueryResult<T>> {
    return this.pool.query<T>(text, params);
  }

  async transaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
    // Manejo de transacciones encapsulado
  }
}
```

[`auth-service/src/auth/services/auth.service.ts`](auth-service/src/auth/services/auth.service.ts) — Usa `DatabaseService`, no `Pool` directamente
```typescript
@Injectable()
export class AuthService {
  constructor(private readonly db: DatabaseService) {}
}
```

**Repository como abstracción de persistencia:**
`NotificationRepository` abstrae los detalles de la base de datos. `NotificationWorkflowService` (alto nivel) depende de `NotificationRepository` (abstracción), no de SQL directo:

[`notification-service/src/notification/repositories/notification.repository.ts`](notification-service/src/notification/repositories/notification.repository.ts) — Abstracción de persistencia

[`notification-service/src/notification/services/notification-workflow.service.ts`](notification-service/src/notification/services/notification-workflow.service.ts) — Depende de abstracción, no de SQL directo
```typescript
@Injectable()
export class NotificationWorkflowService {
  constructor(
    private readonly repository: NotificationRepository,  // Abstracción
    private readonly mailService: MailService,             // Abstracción
  ) {}

  private async sendTrackedEmail(input) {
    const notificationId = await this.repository.createAttempt(input);
    await this.mailService.send(input);
    await this.repository.markSent(notificationId);
  }
}
```

---
![alt text](img/image%20copy.png)
## Resumen Visual

```
                          src/
                           │
        ┌──────────────────┼──────────────────┐
        │                  │                  │
   microservicios     protobufs/           client/
   (SRP: c/u su       (contratos         (frontend
    responsabilidad)   extensibles)       React)
        │                  │
        │                  │
   ┌────┴─────┬──────┬────┴───┬──────────┐
   │          │      │        │          │
controller/ service/ repo/  entities/  module.ts
  (ISP:     (DIP:   (DIP:   (OCP:     (OCP:
   solo      depende  abstrae  interfaces  extensible
   expone    de       la BD)   extensibles) via DI)
   lo        abstracc.
   necesario)
```

DIP: Todos dependen de abstracciones (interfaces/contratos gRPC)
OCP: Contratos .proto extensibles, módulos NestJS extensibles
LSP: Mismo contrato gRPC en todos los servicios, cualquier implementación funciona
ISP: Cada servicio/servicio interno expone solo lo necesario
