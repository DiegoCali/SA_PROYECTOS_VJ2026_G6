FROM node:20-alpine AS builder

WORKDIR /app

COPY src/auth-service/package*.json ./
RUN npm install

COPY src/auth-service/ .
COPY src/protobufs/auth.proto ../protobufs/auth.proto
COPY src/protobufs/auth-service-notification-service/notification.proto ../protobufs/auth-service-notification-service/notification.proto
COPY src/protobufs/auth-service-subscription-service/subscription.proto ../protobufs/auth-service-subscription-service/subscription.proto

RUN npm run build

FROM node:20-alpine

WORKDIR /app

COPY src/auth-service/package*.json ./
RUN npm install --omit=dev

COPY --from=builder /app/dist ./dist

EXPOSE 3000 50051

CMD ["node", "dist/main"]
