package main

import (
	"encoding/json"
	"fmt"
	"log"
	"net"
	"net/http"
	"os"

	"google.golang.org/grpc"
	"google.golang.org/grpc/health"
	"google.golang.org/grpc/health/grpc_health_v1"
	"google.golang.org/grpc/reflection"

	"history-service/internal/config"
	"history-service/internal/database"
	"history-service/internal/logger"
	"history-service/internal/metrics"
	pb "history-service/internal/pb/historial"
	"history-service/internal/server"
	"history-service/internal/service"
)

func main() {
	logger.SetContext("Bootstrap")
	logger.Info("starting", map[string]any{
		"grpc_host": config.Load().GRPCHost,
		"grpc_port": config.Load().GRPCPort,
	})

	cfg := config.Load()

	db, err := database.Connect(cfg.DatabaseURL)
	if err != nil {
		logger.Error("db connect failed", map[string]any{"err": err})
		log.Fatalf("failed to connect to database: %v", err)
	}
	defer db.Close()

	svc := service.NewHistoryService(db)
	grpcSrv := server.NewGRPCServer(svc)

	lis, err := net.Listen("tcp", fmt.Sprintf("%s:%s", cfg.GRPCHost, cfg.GRPCPort))
	if err != nil {
		logger.Error("grpc listen failed", map[string]any{"err": err})
		log.Fatalf("failed to listen gRPC: %v", err)
	}

	s := grpc.NewServer()
	pb.RegisterHistoryServiceServer(s, grpcSrv)

	healthSrv := health.NewServer()
	grpc_health_v1.RegisterHealthServer(s, healthSrv)
	healthSrv.SetServingStatus("history-service", grpc_health_v1.HealthCheckResponse_SERVING)

	reflection.Register(s)

	startHealthHTTP(cfg.GRPCHost, cfg.HTTPPort)

	logger.Info("history-service listening", map[string]any{
		"grpc_host": cfg.GRPCHost,
		"grpc_port": cfg.GRPCPort,
		"http_port": cfg.HTTPPort,
	})

	if err := s.Serve(lis); err != nil {
		logger.Error("grpc serve failed", map[string]any{"err": err})
		log.Fatalf("failed to serve gRPC: %v", err)
	}
}

func startHealthHTTP(host, port string) {
	mux := http.NewServeMux()
	mux.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusOK)
		_ = json.NewEncoder(w).Encode(map[string]string{
			"status":  "ok",
			"service": "history-service",
			"version": "1.0.0",
		})
	})
	mux.Handle("/metrics", metrics.Handler())
	go func() {
		addr := fmt.Sprintf("%s:%s", host, port)
		logger.Info("history-service health HTTP listening", map[string]any{"addr": addr})
		if err := http.ListenAndServe(addr, mux); err != nil {
			logger.Error("health http server error", map[string]any{"err": err})
		}
	}()
}

func osEnv(key, fallback string) string {
	if v := osGetenv(key); v != "" {
		return v
	}
	return fallback
}

var osGetenv = os.Getenv
