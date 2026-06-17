FROM node:20-alpine AS builder

WORKDIR /app

RUN corepack enable

COPY src/notification-service/package.json src/notification-service/pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

COPY src/notification-service/ .
COPY src/protobufs/auth-service-notification-service/notification.proto /protobufs/auth-service-notification-service/notification.proto
COPY src/protobufs/auth.proto /protobufs/auth.proto

RUN pnpm run build

FROM node:20-alpine

RUN addgroup -S appgroup && adduser -S appuser -G appgroup

WORKDIR /app
ENV NODE_ENV=production

RUN corepack enable

COPY src/notification-service/package.json src/notification-service/pnpm-lock.yaml ./
RUN pnpm install --prod --frozen-lockfile && pnpm store prune

COPY --from=builder /app/dist ./dist

USER appuser

EXPOSE 3004 50054

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3004/health || exit 1

CMD ["node", "dist/main"]
