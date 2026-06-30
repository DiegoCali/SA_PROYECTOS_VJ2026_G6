FROM node:20-alpine AS builder

WORKDIR /app

# Vite inyecta las variables VITE_* en tiempo de build (quedan fijas en el bundle).
# .env/.env.* están excluidos del contexto de build (.dockerignore), así que hay
# que pasarlas explícitamente como build-arg.
ARG VITE_API_GATEWAY_URL
ENV VITE_API_GATEWAY_URL=$VITE_API_GATEWAY_URL

COPY src/client/package*.json ./
RUN npm install

COPY src/client/ .

RUN npm run build

FROM nginx:1.27-alpine

RUN addgroup -S appgroup && adduser -S appuser -G appgroup

COPY src/client/nginx.conf.template /etc/nginx/conf.d/default.conf.template
COPY src/client/entrypoint.sh /entrypoint.sh
COPY --from=builder /app/dist /usr/share/nginx/html

RUN chmod g+x /entrypoint.sh && \
    chown -R appuser:appgroup /var/cache/nginx /var/log/nginx /etc/nginx/conf.d && \
    touch /var/run/nginx.pid && chown appuser:appgroup /var/run/nginx.pid

USER appuser

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://127.0.0.1:80/ || exit 1

CMD ["/entrypoint.sh"]
