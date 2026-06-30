FROM node:20-alpine AS builder

WORKDIR /app

COPY src/watch-party-service/package*.json ./
RUN npm install --legacy-peer-deps

COPY src/watch-party-service/ .
COPY src/protobufs/watch-party.proto src/proto/watch-party.proto
COPY src/protobufs/auth-service-subscription-service/subscription.proto src/proto/subscription.proto

RUN npm run build

FROM node:20-alpine

RUN addgroup -S appgroup && adduser -S appuser -G appgroup

WORKDIR /app

COPY src/watch-party-service/package*.json ./
RUN npm install --omit=dev --legacy-peer-deps && npm cache clean --force

COPY --from=builder /app/dist ./dist

USER appuser

EXPOSE 3005 50058

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://127.0.0.1:3005/health || exit 1

CMD ["node", "dist/main"]
