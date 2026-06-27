package config

import (
	"os"
	"testing"
)

func TestLoadUsesDefaults(t *testing.T) {
	for _, key := range []string{"GRPC_HOST", "GRPC_PORT", "HTTP_PORT", "DATABASE_URL", "CATALOG_ADDR"} {
		t.Setenv(key, "")
	}
	cfg := Load()
	if cfg.GRPCHost != "0.0.0.0" {
		t.Errorf("expected GRPCHost=0.0.0.0, got %q", cfg.GRPCHost)
	}
	if cfg.GRPCPort != "50051" {
		t.Errorf("expected GRPCPort=50051, got %q", cfg.GRPCPort)
	}
	if cfg.HTTPPort != "3007" {
		t.Errorf("expected HTTPPort=3007, got %q", cfg.HTTPPort)
	}
	if cfg.DatabaseURL == "" {
		t.Errorf("expected non-empty DatabaseURL")
	}
	if cfg.CatalogAddr != "catalog-service:50052" {
		t.Errorf("expected CatalogAddr=catalog-service:50052, got %q", cfg.CatalogAddr)
	}
}

func TestLoadUsesEnv(t *testing.T) {
	t.Setenv("GRPC_HOST", "127.0.0.1")
	t.Setenv("GRPC_PORT", "60000")
	t.Setenv("HTTP_PORT", "8123")
	t.Setenv("DATABASE_URL", "postgres://x/y")
	t.Setenv("CATALOG_ADDR", "cat:50000")

	cfg := Load()
	if cfg.GRPCHost != "127.0.0.1" {
		t.Errorf("expected 127.0.0.1, got %q", cfg.GRPCHost)
	}
	if cfg.GRPCPort != "60000" {
		t.Errorf("expected 60000, got %q", cfg.GRPCPort)
	}
	if cfg.HTTPPort != "8123" {
		t.Errorf("expected 8123, got %q", cfg.HTTPPort)
	}
	if cfg.DatabaseURL != "postgres://x/y" {
		t.Errorf("expected postgres://x/y, got %q", cfg.DatabaseURL)
	}
	if cfg.CatalogAddr != "cat:50000" {
		t.Errorf("expected cat:50000, got %q", cfg.CatalogAddr)
	}
}

func TestGetEnvFallsBack(t *testing.T) {
	os.Unsetenv("MY_UNSET_VAR")
	if got := getEnv("MY_UNSET_VAR", "fallback"); got != "fallback" {
		t.Errorf("expected fallback, got %q", got)
	}
}
