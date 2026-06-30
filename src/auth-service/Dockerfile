FROM node:20-alpine AS builder

WORKDIR /app

COPY src/auth-service/package*.json ./
RUN npm install --legacy-peer-deps

COPY src/auth-service/ .
COPY src/protobufs/auth.proto ../protobufs/auth.proto
COPY src/protobufs/auth-service-notification-service/notification.proto ../protobufs/auth-service-notification-service/notification.proto
COPY src/protobufs/auth-service-subscription-service/subscription.proto ../protobufs/auth-service-subscription-service/subscription.proto

RUN npm run build

FROM node:20-alpine

RUN addgroup -S appgroup && adduser -S appuser -G appgroup

WORKDIR /app

COPY src/auth-service/package*.json ./
RUN npm install --omit=dev --legacy-peer-deps && npm cache clean --force

COPY --from=builder /app/dist ./dist

USER appuser

EXPOSE 3000 50051

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://127.0.0.1:3000/health || exit 1

CMD ["node", "dist/main"]
