#!/bin/sh
set -e

protoc --go_out=. --go_opt=module=history-service \
  --go-grpc_out=. --go-grpc_opt=module=history-service \
  --proto_path=../../protobufs \
  ../../protobufs/history_service.proto

echo "Proto code generated in internal/pb/historial/"
