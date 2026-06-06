# notification-service

Microservicio de Quetxal TV encargado de enviar notificaciones por correo electrónico.

El servicio recibe solicitudes internas mediante gRPC, genera el contenido del correo, registra la trazabilidad del intento en PostgreSQL y realiza el envío usando la configuración SMTP definida por variables de entorno.

## Responsabilidad

Este microservicio centraliza el envío de correos relacionados con eventos internos del sistema.

Casos soportados:

| Evento                         | Método gRPC                    | Respuesta                  |
| ------------------------------ | ------------------------------ | -------------------------- |
| Registro de usuario            | `SendRegistrationConfirmation` | `NotificationResponse`     |
| Compra o contratación de plan  | `SendPurchaseReceipt`          | `NotificationResponse`     |
| Nueva publicación de contenido | `SendNewContentAlert`          | `BulkNotificationResponse` |

El servicio no expone operaciones directas para clientes externos. Su comunicación está pensada para integraciones internas entre microservicios.

## Arquitectura interna

| Componente                      | Función                                                             |
| ------------------------------- | ------------------------------------------------------------------- |
| `NotificationController`        | Expone los métodos gRPC definidos en `notification.proto`.          |
| `NotificationService`           | Coordina la lógica principal de notificaciones.                     |
| `NotificationValidationService` | Valida y normaliza los datos recibidos.                             |
| `NotificationTemplateService`   | Genera el asunto, texto plano y HTML del correo.                    |
| `NotificationWorkflowService`   | Controla el flujo de registro, envío y manejo de errores.           |
| `NotificationRepository`        | Registra y actualiza los intentos de notificación en base de datos. |
| `MailService`                   | Envía correos usando Nodemailer y SMTP.                             |

Flujo general:

1. Un microservicio interno invoca un método gRPC.
2. Se validan y normalizan los datos recibidos.
3. Se genera el contenido del correo.
4. Se registra el intento de envío.
5. Se intenta enviar el correo por SMTP.
6. Se actualiza el estado del intento.
7. Se retorna la respuesta correspondiente.

Si ocurre un error de validación, el correo no se envía y el intento queda registrado como fallido. Si falla el proveedor SMTP, el error también queda trazado en base de datos.

## Contrato gRPC

Archivo fuente:

```text
src/notification-service/src/proto/notification.proto
```

Servicio definido:

```proto
service NotificationService {
  rpc SendRegistrationConfirmation (RegistrationConfirmationRequest) returns (NotificationResponse);
  rpc SendPurchaseReceipt (PurchaseReceiptRequest) returns (NotificationResponse);
  rpc SendNewContentAlert (NewContentAlertRequest) returns (BulkNotificationResponse);
}
```

Tipos principales:

| Tipo                              | Uso                                                           |
| --------------------------------- | ------------------------------------------------------------- |
| `RegistrationConfirmationRequest` | Datos básicos del usuario registrado.                         |
| `PurchaseReceiptRequest`          | Datos del usuario, plan, monto, moneda y pago.                |
| `NewContentAlertRequest`          | Lista de destinatarios y datos del contenido publicado.       |
| `NotificationResponse`            | Resultado de una notificación individual.                     |
| `BulkNotificationResponse`        | Resultado de una notificación enviada a varios destinatarios. |

## Base de datos

El servicio utiliza PostgreSQL para registrar la trazabilidad de los envíos.

Script inicial:

```text
src/notification-service/ddl/init.sql
```

Objetos principales:

| Objeto                                     | Propósito                                           |
| ------------------------------------------ | --------------------------------------------------- |
| `notificaciones_correo`                    | Tabla principal de intentos de notificación.        |
| `fn_registrar_notificacion_correo`         | Registra un nuevo intento de envío.                 |
| `fn_actualizar_estado_notificacion_correo` | Actualiza el estado del intento.                    |
| `fn_normalizar_uuid_notificacion`          | Normaliza identificadores de usuario cuando aplica. |
| `trg_set_enviado_en_notificacion_correo`   | Asigna automáticamente la fecha de envío.           |
| `vw_notificaciones_correo_resumen`         | Resume notificaciones por tipo y estado.            |

Estados utilizados:

```text
PENDIENTE
ENVIADO
FALLIDO
```

## Configuración

El servicio se configura mediante variables de entorno. El archivo de referencia es:

```text
src/notification-service/.env.example
```

Variables principales:

| Variable                                                                  | Descripción                            |
| ------------------------------------------------------------------------- | -------------------------------------- |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`                 | Conexión a PostgreSQL.                 |
| `HTTP_PORT`                                                               | Puerto HTTP para endpoints auxiliares. |
| `GRPC_HOST`, `GRPC_PORT`                                                  | Host y puerto del servidor gRPC.       |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`                                   | Configuración del servidor SMTP.       |
| `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`                                 | Credenciales y remitente del correo.   |
| `SMTP_CONNECTION_TIMEOUT`, `SMTP_GREETING_TIMEOUT`, `SMTP_SOCKET_TIMEOUT` | Timeouts del cliente SMTP.             |

No se deben versionar archivos `.env` con credenciales reales. Solo debe mantenerse `.env.example`.

## Ejecución

Desde la carpeta del microservicio:

```bash
cd src/notification-service
docker-compose up -d
```

Desde la raíz del proyecto:

```bash
docker-compose -f docker-compose.local.yml up -d notification-service notification-service-db
```

Puertos por defecto:

| Puerto  | Uso                        |
| ------- | -------------------------- |
| `3004`  | HTTP health/info.          |
| `50054` | gRPC notification-service. |
| `5436`  | PostgreSQL local.          |

Endpoints HTTP auxiliares:

| Ruta          | Respuesta                              |
| ------------- | -------------------------------------- |
| `GET /health` | Estado básico del servicio.            |
| `GET /`       | Información general del microservicio. |

## Desarrollo

Instalar dependencias:

```bash
pnpm install
```

Ejecutar en modo desarrollo:

```bash
pnpm start:dev
```

Ejecutar pruebas:

```bash
pnpm test
```

Compilar:

```bash
pnpm build
```

El proyecto incluye pruebas unitarias para validación, plantillas, repositorio y flujo principal de notificaciones.

## Integración con otros servicios

* `auth-service` puede invocar `SendRegistrationConfirmation` después de registrar una cuenta.
* `subscription-service` puede invocar `SendPurchaseReceipt` al confirmar una compra o contratación.
* `catalog-service` puede invocar `SendNewContentAlert` cuando se publique nuevo contenido.

Un fallo en el envío de correo no debe revertir el flujo de negocio del microservicio que originó la solicitud. El resultado se devuelve de forma controlada y queda registrado para trazabilidad.
