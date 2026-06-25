FROM golang:1.22-alpine AS builder

WORKDIR /app

COPY src/history-service/go.mod src/history-service/go.sum ./
RUN go mod download

COPY src/history-service/ .

RUN CGO_ENABLED=0 GOOS=linux go build -o /history-service ./cmd/server

FROM alpine:3.20

RUN apk --no-cache add ca-certificates && \
    addgroup -S appgroup && adduser -S appuser -G appgroup

COPY --from=builder /history-service .

USER appuser

EXPOSE 50057 3007

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://127.0.0.1:3007/health || exit 1

CMD ["./history-service"]
