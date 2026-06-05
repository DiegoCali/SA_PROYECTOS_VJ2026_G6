# Protocol Buffers (gRPC Contratos)

En esta carpeta se almacenan los archivos `.proto`. 
Estos archivos son el **contrato estricto** que define cómo se comunican los microservicios entre sí en formato binario.

## ¿Cómo funciona?
1. Se definen los servicios y mensajes en el archivo `.proto` (ejemplo: `auth.proto`).
2. Utilizando el compilador `protoc`, se genera el código cliente/servidor automáticamente para TypeScript, Go o Python.
3. Si el API Gateway (escrito digamos en TypeScript) necesita validar un token, importa el código generado y llama a `ValidateToken` del Auth Service (escrito en Go) de forma síncrona como si fuera una función local.
