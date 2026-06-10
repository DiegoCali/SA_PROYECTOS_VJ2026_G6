FROM node:20-alpine AS builder

WORKDIR /app

COPY src/catalog-service/package*.json ./
RUN npm install

COPY src/catalog-service/ .
COPY src/protobufs/catalog_service.proto src/proto/catalog_service.proto

RUN npm run build

FROM node:20-alpine

WORKDIR /app

COPY src/catalog-service/package*.json ./
RUN npm install --omit=dev

COPY --from=builder /app/dist ./dist

EXPOSE 50053

CMD ["node", "dist/server.js"]
