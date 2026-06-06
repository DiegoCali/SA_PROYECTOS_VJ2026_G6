package service

import (
	"context"
	"database/sql"
	"time"

	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"

	"history-service/internal/repository"
)

type HistoryService struct {
	repo repository.Repository
}

func NewHistoryService(db *sql.DB) *HistoryService {
	return &HistoryService{
		repo: repository.NewHistoryRepo(db),
	}
}

type PlaybackPoint struct {
	ContenidoID          string
	EpisodioID           *string
	ProgresoSegundos     int32
	Completado           bool
	UltimaReproduccionEn time.Time
}

type PlaybackSummary struct {
	ContenidoID          string
	EpisodioID           *string
	ProgresoSegundos     int32
	Completado           bool
	UltimaReproduccionEn time.Time
}

func (s *HistoryService) GetPlaybackProgress(ctx context.Context, perfilID, contenidoID string, episodioID *string) (*PlaybackPoint, error) {
	if perfilID == "" || contenidoID == "" {
		return nil, status.Error(codes.InvalidArgument, "perfil_id and contenido_id are required")
	}

	h, err := s.repo.GetProgress(ctx, perfilID, contenidoID, episodioID)
	if err != nil {
		return nil, status.Errorf(codes.Internal, "failed to get progress: %v", err)
	}

	if h == nil {
		return &PlaybackPoint{
			ContenidoID:      contenidoID,
			EpisodioID:       episodioID,
			ProgresoSegundos: 0,
			Completado:       false,
		}, nil
	}

	return &PlaybackPoint{
		ContenidoID:          h.ContenidoID,
		EpisodioID:           h.EpisodioID,
		ProgresoSegundos:     h.ProgresoSegundos,
		Completado:           h.Completado,
		UltimaReproduccionEn: h.UltimaReproduccionEn,
	}, nil
}

func (s *HistoryService) SaveProgress(ctx context.Context, perfilID, contenidoID string, episodioID *string, progresoSegundos int32, completado bool) (string, error) {
	if perfilID == "" || contenidoID == "" {
		return "", status.Error(codes.InvalidArgument, "perfil_id and contenido_id are required")
	}
	if progresoSegundos < 0 {
		return "", status.Error(codes.InvalidArgument, "progreso_segundos must be non-negative")
	}

	id, err := s.repo.UpsertProgress(ctx, perfilID, contenidoID, episodioID, progresoSegundos, completado)
	if err != nil {
		return "", status.Errorf(codes.Internal, "failed to save progress: %v", err)
	}
	return id, nil
}

func (s *HistoryService) ListRecentHistory(ctx context.Context, perfilID string, limit int32) ([]PlaybackSummary, error) {
	if perfilID == "" {
		return nil, status.Error(codes.InvalidArgument, "perfil_id is required")
	}
	if limit <= 0 || limit > 50 {
		limit = 5
	}

	rows, err := s.repo.ListRecent(ctx, perfilID, limit)
	if err != nil {
		return nil, status.Errorf(codes.Internal, "failed to list history: %v", err)
	}

	summaries := make([]PlaybackSummary, 0, len(rows))
	for _, h := range rows {
		summaries = append(summaries, PlaybackSummary{
			ContenidoID:          h.ContenidoID,
			EpisodioID:           h.EpisodioID,
			ProgresoSegundos:     h.ProgresoSegundos,
			Completado:           h.Completado,
			UltimaReproduccionEn: h.UltimaReproduccionEn,
		})
	}
	return summaries, nil
}
