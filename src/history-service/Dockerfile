FROM golang:1.26-alpine AS builder

RUN apk add --no-cache protoc

WORKDIR /app

COPY src/history-service/go.mod src/history-service/go.sum ./
RUN go mod download

RUN go install google.golang.org/protobuf/cmd/protoc-gen-go@latest \
    && go install google.golang.org/grpc/cmd/protoc-gen-go-grpc@latest

COPY src/history-service/ .
COPY src/protobufs/history_service.proto /proto/history_service.proto

RUN protoc --go_out=. --go_opt=module=history-service \
    --go-grpc_out=. --go-grpc_opt=module=history-service \
    --proto_path=/proto \
    /proto/history_service.proto

RUN CGO_ENABLED=0 GOOS=linux go build -o /history-service ./cmd/server

FROM alpine:latest
RUN apk --no-cache add ca-certificates
COPY --from=builder /history-service .
EXPOSE 50051
CMD ["./history-service"]
