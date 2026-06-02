# API Gateway

El API Gateway es el **único punto de entrada** público para los clientes (Web, Móvil, Smart TV). 
Según el enunciado: "Ningún Cliente externo puede comunicarse directamente con los microservicios del backend".

## Responsabilidades
1. **Enrutamiento (Routing):** Recibe solicitudes HTTP/REST del cliente externo y las traduce a llamadas internas **gRPC** hacia los demás microservicios.
2. **Seguridad (Autenticación):** Intercepta peticiones, extrae el JWT o Session Cookie, lo valida (comunicándose por gRPC con el auth-service) y bloquea o permite el paso.

## ¿Por qué no tiene base de datos (ddl)?
El API Gateway es un servicio *Stateless* (sin estado). Su trabajo es rutear y orquestar, no almacenar información persistente; de eso se encargan los demás microservicios.
