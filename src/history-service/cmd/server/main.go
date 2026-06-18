package main

import (
	"encoding/json"
	"fmt"
	"log"
	"net"
	"net/http"

	"google.golang.org/grpc"
	"google.golang.org/grpc/health"
	"google.golang.org/grpc/health/grpc_health_v1"
	"google.golang.org/grpc/reflection"

	"history-service/internal/config"
	"history-service/internal/database"
	pb "history-service/internal/pb/historial"
	"history-service/internal/server"
	"history-service/internal/service"
)

func main() {
	cfg := config.Load()

	db, err := database.Connect(cfg.DatabaseURL)
	if err != nil {
		log.Fatalf("failed to connect to database: %v", err)
	}
	defer db.Close()

	svc := service.NewHistoryService(db)
	grpcSrv := server.NewGRPCServer(svc)

	lis, err := net.Listen("tcp", fmt.Sprintf("%s:%s", cfg.GRPCHost, cfg.GRPCPort))
	if err != nil {
		log.Fatalf("failed to listen gRPC: %v", err)
	}

	s := grpc.NewServer()
	pb.RegisterHistoryServiceServer(s, grpcSrv)

	healthSrv := health.NewServer()
	grpc_health_v1.RegisterHealthServer(s, healthSrv)
	healthSrv.SetServingStatus("history-service", grpc_health_v1.HealthCheckResponse_SERVING)

	reflection.Register(s)

	startHealthHTTP(cfg.GRPCHost, cfg.HTTPPort)

	log.Printf("history-service gRPC listening on %s:%s", cfg.GRPCHost, cfg.GRPCPort)
	if err := s.Serve(lis); err != nil {
		log.Fatalf("failed to serve gRPC: %v", err)
	}
}

func startHealthHTTP(host, port string) {
	mux := http.NewServeMux()
	mux.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusOK)
		json.NewEncoder(w).Encode(map[string]string{
			"status":  "ok",
			"service": "history-service",
			"version": "1.0.0",
		})
	})
	go func() {
		addr := fmt.Sprintf("%s:%s", host, port)
		log.Printf("history-service health HTTP on %s", addr)
		if err := http.ListenAndServe(addr, mux); err != nil {
			log.Printf("health HTTP server error: %v", err)
		}
	}()
}
