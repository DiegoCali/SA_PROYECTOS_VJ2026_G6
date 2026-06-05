# Protocol Buffers (gRPC Contratos)

En esta carpeta se almacenan los archivos `.proto`. 
Estos archivos son el **contrato estricto** que define cómo se comunican los microservicios entre sí en formato binario.

## Organización

| Archivo / Directorio | Contenido |
|----------------------|-----------|
| `fx_service.proto` | Contrato del FXService (API Gateway → FX Service) |
| `history_service.proto` | Contrato del HistoryService (API Gateway → History Service) |
| `historial-catalogo/` | Contratos entre HistoryService y CatalogService (comunicación interna) |

## ¿Cómo funciona?
1. Se definen los servicios y mensajes en el archivo `.proto`.
2. Utilizando el compilador `protoc`, se genera el código cliente/servidor automáticamente para TypeScript, Go o Python.
3. El API Gateway importa el código generado y llama a los RPC de forma síncrona como si fuera una función local.
