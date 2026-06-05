package repository

import (
	"context"
	"database/sql"
	"time"
)

type HistorialReproduccion struct {
	ID                   string
	PerfilID             string
	ContenidoID          string
	EpisodioID           *string
	ProgresoSegundos     int32
	Completado           bool
	UltimaReproduccionEn time.Time
	CreatedAt            time.Time
	UpdatedAt            time.Time
}

type Repository interface {
	UpsertProgress(ctx context.Context, h HistorialReproduccion) (string, error)
	GetProgress(ctx context.Context, perfilID, contenidoID string, episodioID *string) (*HistorialReproduccion, error)
	ListRecent(ctx context.Context, perfilID string, limit int32) ([]HistorialReproduccion, error)
}

type historyRepo struct {
	db *sql.DB
}

func NewHistoryRepo(db *sql.DB) Repository {
	return &historyRepo{db: db}
}
