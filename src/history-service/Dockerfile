FROM golang:1.22-alpine AS builder

WORKDIR /app

COPY src/history-service/go.mod src/history-service/go.sum ./
RUN go mod download

COPY src/history-service/ .

RUN CGO_ENABLED=0 GOOS=linux go build -o /history-service ./cmd/server

FROM alpine:latest
RUN apk --no-cache add ca-certificates
COPY --from=builder /history-service .
EXPOSE 50051
CMD ["./history-service"]
