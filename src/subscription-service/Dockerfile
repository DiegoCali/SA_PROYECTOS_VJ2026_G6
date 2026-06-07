FROM node:20-alpine AS builder

WORKDIR /app

COPY src/subscription-service/package*.json ./
RUN npm install

COPY src/subscription-service/ .
COPY src/protobufs/auth-service-subscription-service/subscription.proto src/proto/subscription.proto
COPY src/protobufs/fx_service.proto src/proto/fx_service.proto
COPY src/protobufs/auth-service-notification-service/notification.proto src/proto/notification.proto

RUN npm run build

FROM node:20-alpine

WORKDIR /app

COPY src/subscription-service/package*.json ./
RUN npm install --omit=dev

COPY --from=builder /app/dist ./dist

EXPOSE 3002 50052

CMD ["node", "dist/main"]
