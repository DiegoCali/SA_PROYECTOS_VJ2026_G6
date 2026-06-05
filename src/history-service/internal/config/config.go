package config

import "os"

type Config struct {
	DatabaseURL string
	GRPCPort    string
	HTTPPort    string
	CatalogAddr string
	Environment string
}

func Load() *Config {
	return &Config{
		DatabaseURL: getEnv("DATABASE_URL", "postgres://postgres:password@db:5432/history_service_db?sslmode=disable"),
		GRPCPort:    getEnv("GRPC_PORT", "50051"),
		HTTPPort:    getEnv("HTTP_PORT", "8080"),
		CatalogAddr: getEnv("CATALOG_ADDR", "catalog-service:50052"),
		Environment: getEnv("ENV", "local"),
	}
}

func getEnv(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
