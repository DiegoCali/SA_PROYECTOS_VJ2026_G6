FROM node:20-alpine AS builder

WORKDIR /app

COPY src/catalog-service/package*.json ./
RUN npm install --legacy-peer-deps

COPY src/catalog-service/ .
COPY src/protobufs/catalog_service.proto src/proto/catalog_service.proto

RUN npm run build

FROM node:20-alpine

RUN addgroup -S appgroup && adduser -S appuser -G appgroup

WORKDIR /app

COPY src/catalog-service/package*.json ./
RUN npm install --omit=dev --legacy-peer-deps && npm cache clean --force

COPY --from=builder /app/dist ./dist

USER appuser

EXPOSE 50053 3003

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3003/health || exit 1

CMD ["node", "dist/server.js"]
