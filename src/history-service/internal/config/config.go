package config

import "os"

type Config struct {
	GRPCHost    string
	GRPCPort    string
	HTTPPort    string
	DatabaseURL string
	CatalogAddr string
}

func Load() *Config {
	return &Config{
		GRPCHost:    getEnv("GRPC_HOST", "0.0.0.0"),
		GRPCPort:    getEnv("GRPC_PORT", "50051"),
		HTTPPort:    getEnv("HTTP_PORT", "3007"),
		DatabaseURL: getEnv("DATABASE_URL", "postgres://postgres:password@db:5432/history_service_db?sslmode=disable"),
		CatalogAddr: getEnv("CATALOG_ADDR", "catalog-service:50052"),
	}
}

func getEnv(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
