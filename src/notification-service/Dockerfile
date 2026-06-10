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

WORKDIR /app
ENV NODE_ENV=production

RUN corepack enable

COPY src/notification-service/package.json src/notification-service/pnpm-lock.yaml ./
RUN pnpm install --prod --frozen-lockfile

COPY --from=builder /app/dist ./dist

EXPOSE 3004 50054

CMD ["node", "dist/main"]
