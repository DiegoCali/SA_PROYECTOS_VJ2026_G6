# watch-party-service

Microservicio de **Watch Party** (reproducción sincronizada en tiempo real) para Quetxal TV.

Encapsula toda la lógica de dominio que antes vivía en el api-gateway: crear/unirse a salas, el estado
de reproducción del anfitrión, y la regla de que **solo los usuarios Premium** pueden iniciar una sala.
El api-gateway quedó solo como proxy WebSocket ↔ gRPC.

## Responsabilidades

- Estado de las salas en **Redis propio** (claves `wp:room:{code}`, con TTL).
- Validación de plan Premium llamando por gRPC a `subscription-service`.
- Regla "solo el anfitrión controla": `UpdatePlayback` compara el `userId` contra el `hostUserId` de la
  sala.
- Push en tiempo real al gateway vía gRPC **server-streaming** (`SubscribeEvents`), alimentado por un
  `Subject` en memoria (`RoomEventsService`). Corre con **1 réplica**.

## Puertos

- gRPC: `50058`
- HTTP (health): `3005`

## Contrato gRPC

Ver `../protobufs/watch-party.proto`. RPCs: `CreateRoom`, `JoinRoom`, `UpdatePlayback`, `EndRoom`,
`LeaveRoom` (unarios) y `SubscribeEvents` (server-streaming de `RoomEvent`).

## Desarrollo

```bash
npm install
npm run sync:proto   # copia los .proto desde ../protobufs/
npm run start:dev
npm test
```
