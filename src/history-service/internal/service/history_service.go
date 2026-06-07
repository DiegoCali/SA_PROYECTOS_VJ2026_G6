package service

import (
	"context"
	"database/sql"
	"log"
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
	ContenidoID           string
	EpisodioID            *string
	ProgresoSegundos      int32
	DuracionTotalSegundos int32
	Completado            bool
	UltimaReproduccionEn  time.Time
}

type PlaybackSummary struct {
	ContenidoID           string
	EpisodioID            *string
	ProgresoSegundos      int32
	DuracionTotalSegundos int32
	Completado            bool
	UltimaReproduccionEn  time.Time
}

func (s *HistoryService) GetPlaybackProgress(ctx context.Context, perfilID, contenidoID string, episodioID *string) (*PlaybackPoint, error) {
	log.Printf("[HistoryService] GetPlaybackProgress: perfilID=%s contenidoID=%s episodioID=%v", perfilID, contenidoID, episodioID)
	if perfilID == "" || contenidoID == "" {
		return nil, status.Error(codes.InvalidArgument, "perfil_id and contenido_id are required")
	}

	h, err := s.repo.GetProgress(ctx, perfilID, contenidoID, episodioID)
	if err != nil {
		log.Printf("[HistoryService] GetProgress error: %v", err)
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
		ContenidoID:           h.ContenidoID,
		EpisodioID:            h.EpisodioID,
		ProgresoSegundos:      h.ProgresoSegundos,
		DuracionTotalSegundos: h.DuracionTotalSegundos,
		Completado:            h.Completado,
		UltimaReproduccionEn:  h.UltimaReproduccionEn,
	}, nil
}

func (s *HistoryService) SaveProgress(ctx context.Context, perfilID, contenidoID string, episodioID *string, progresoSegundos int32, duracionTotalSegundos int32, completado bool) (string, error) {
	log.Printf("[HistoryService] SaveProgress: perfilID=%s contenidoID=%s episodioID=%v progresoSegundos=%d duracionTotal=%d completado=%v",
		perfilID, contenidoID, episodioID, progresoSegundos, duracionTotalSegundos, completado)
	if perfilID == "" || contenidoID == "" {
		return "", status.Error(codes.InvalidArgument, "perfil_id and contenido_id are required")
	}
	if progresoSegundos < 0 {
		return "", status.Error(codes.InvalidArgument, "progreso_segundos must be non-negative")
	}

	id, err := s.repo.UpsertProgress(ctx, perfilID, contenidoID, episodioID, progresoSegundos, duracionTotalSegundos, completado)
	if err != nil {
		log.Printf("[HistoryService] UpsertProgress error: %v", err)
		return "", status.Errorf(codes.Internal, "failed to save progress: %v", err)
	}
	log.Printf("[HistoryService] SaveProgress success: id=%s", id)
	return id, nil
}

func (s *HistoryService) ListRecentHistory(ctx context.Context, perfilID string, limit int32) ([]PlaybackSummary, error) {
	log.Printf("[HistoryService] ListRecentHistory: perfilID=%s limit=%d", perfilID, limit)
	if perfilID == "" {
		return nil, status.Error(codes.InvalidArgument, "perfil_id is required")
	}
	if limit <= 0 || limit > 50 {
		limit = 5
	}

	rows, err := s.repo.ListRecent(ctx, perfilID, limit)
	if err != nil {
		log.Printf("[HistoryService] ListRecent error: %v", err)
		return nil, status.Errorf(codes.Internal, "failed to list history: %v", err)
	}

	log.Printf("[HistoryService] ListRecentHistory: returned %d items", len(rows))

	summaries := make([]PlaybackSummary, 0, len(rows))
	for _, h := range rows {
		summaries = append(summaries, PlaybackSummary{
			ContenidoID:           h.ContenidoID,
			EpisodioID:            h.EpisodioID,
			ProgresoSegundos:      h.ProgresoSegundos,
			DuracionTotalSegundos: h.DuracionTotalSegundos,
			Completado:            h.Completado,
			UltimaReproduccionEn:  h.UltimaReproduccionEn,
		})
	}
	return summaries, nil
}
