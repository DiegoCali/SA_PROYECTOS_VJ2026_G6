package repository

import (
	"context"
	"database/sql"
	"time"
)

type HistorialReproduccion struct {
	ID                    string
	PerfilID              string
	ContenidoID           string
	EpisodioID            *string
	ProgresoSegundos      int32
	DuracionTotalSegundos int32
	Completado            bool
	UltimaReproduccionEn  time.Time
}

type Repository interface {
	UpsertProgress(ctx context.Context, perfilID, contenidoID string, episodioID *string, progresoSegundos int32, duracionTotalSegundos int32, completado bool) (string, error)
	GetProgress(ctx context.Context, perfilID, contenidoID string, episodioID *string) (*HistorialReproduccion, error)
	ListRecent(ctx context.Context, perfilID string, limit int32) ([]HistorialReproduccion, error)
}

type historyRepo struct {
	db *sql.DB
}

func NewHistoryRepo(db *sql.DB) Repository {
	return &historyRepo{db: db}
}

func (r *historyRepo) UpsertProgress(ctx context.Context, perfilID, contenidoID string, episodioID *string, progresoSegundos int32, duracionTotalSegundos int32, completado bool) (string, error) {
	var id string
	err := r.db.QueryRowContext(ctx,
		`SELECT upsert_historial_reproduccion($1, $2, $3, $4, $5)`,
		perfilID, contenidoID, episodioID, progresoSegundos, completado,
	).Scan(&id)
	if err != nil {
		return "", err
	}
	if duracionTotalSegundos > 0 {
		_, _ = r.db.ExecContext(ctx,
			`UPDATE historial_reproduccion SET duracion_total_segundos = GREATEST(duracion_total_segundos, $1)
			 WHERE id = $2`,
			duracionTotalSegundos, id,
		)
	}
	return id, nil
}

func (r *historyRepo) GetProgress(ctx context.Context, perfilID, contenidoID string, episodioID *string) (*HistorialReproduccion, error) {
	var h HistorialReproduccion
	err := r.db.QueryRowContext(ctx,
		`SELECT id, progreso_segundos, duracion_total_segundos, completado, ultima_reproduccion_en
		 FROM consultar_progreso($1, $2, $3)`,
		perfilID, contenidoID, episodioID,
	).Scan(&h.ID, &h.ProgresoSegundos, &h.DuracionTotalSegundos, &h.Completado, &h.UltimaReproduccionEn)
	if err == sql.ErrNoRows {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	h.PerfilID = perfilID
	h.ContenidoID = contenidoID
	h.EpisodioID = episodioID
	return &h, nil
}

func (r *historyRepo) ListRecent(ctx context.Context, perfilID string, limit int32) ([]HistorialReproduccion, error) {
	rows, err := r.db.QueryContext(ctx,
		`SELECT id, contenido_id, episodio_id, progreso_segundos, duracion_total_segundos, completado, ultima_reproduccion_en
		 FROM listar_historial_reciente($1, $2)`,
		perfilID, limit,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var result []HistorialReproduccion
	for rows.Next() {
		var h HistorialReproduccion
		if err := rows.Scan(&h.ID, &h.ContenidoID, &h.EpisodioID, &h.ProgresoSegundos, &h.DuracionTotalSegundos, &h.Completado, &h.UltimaReproduccionEn); err != nil {
			return nil, err
		}
		h.PerfilID = perfilID
		result = append(result, h)
	}
	if result == nil {
		result = []HistorialReproduccion{}
	}
	return result, rows.Err()
}
