FROM node:20-alpine AS builder

WORKDIR /app

COPY src/api-gateway/package*.json ./
RUN npm install --legacy-peer-deps

COPY src/api-gateway/ .
COPY src/protobufs/fx_service.proto src/proto/fx_service.proto
COPY src/protobufs/auth.proto src/proto/auth.proto
COPY src/protobufs/auth-service-subscription-service/subscription.proto src/proto/subscription.proto
COPY src/protobufs/rating.proto src/proto/rating.proto
COPY src/protobufs/catalog_service.proto src/proto/catalog_service.proto
COPY src/protobufs/history_service.proto src/proto/history_service.proto
COPY src/protobufs/recommendation.proto src/proto/recommendation.proto
COPY src/protobufs/auth-service-notification-service/notification.proto src/proto/notification.proto
COPY src/protobufs/watch-party.proto src/proto/watch-party.proto

RUN npm run build

FROM node:20-alpine

RUN addgroup -S appgroup && adduser -S appuser -G appgroup

WORKDIR /app

COPY src/api-gateway/package*.json ./
RUN npm install --omit=dev --legacy-peer-deps && npm cache clean --force

COPY --from=builder /app/dist ./dist

USER appuser

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://127.0.0.1:3000/api/health || exit 1

CMD ["node", "dist/main"]
