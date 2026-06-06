FROM node:20-alpine AS builder

WORKDIR /app

COPY src/fx-service/package*.json ./
RUN npm install

COPY src/fx-service/ .
COPY src/protobufs/fx_service.proto src/proto/fx_service.proto

RUN npm run build

FROM node:20-alpine

WORKDIR /app

COPY src/fx-service/package*.json ./
RUN npm install --omit=dev

COPY --from=builder /app/dist ./dist

EXPOSE 3001 50056

CMD ["node", "dist/main"]
