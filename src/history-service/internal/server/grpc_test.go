package server

import (
	"context"
	"errors"
	"testing"
	"time"

	pb "history-service/internal/pb/historial"
	"history-service/internal/service"
)

type fakeService struct {
	getProgressFn  func(ctx context.Context, perfilID, contenidoID string, episodioID *string) (*service.PlaybackPoint, error)
	saveProgressFn func(ctx context.Context, perfilID, contenidoID string, episodioID *string, progresoSegundos int32, duracionTotalSegundos int32, completado bool) (string, error)
	listRecentFn   func(ctx context.Context, perfilID string, limit int32) ([]service.PlaybackSummary, error)
}

func (f *fakeService) GetPlaybackProgress(ctx context.Context, perfilID, contenidoID string, episodioID *string) (*service.PlaybackPoint, error) {
	return f.getProgressFn(ctx, perfilID, contenidoID, episodioID)
}
func (f *fakeService) SaveProgress(ctx context.Context, perfilID, contenidoID string, episodioID *string, progresoSegundos int32, duracionTotalSegundos int32, completado bool) (string, error) {
	return f.saveProgressFn(ctx, perfilID, contenidoID, episodioID, progresoSegundos, duracionTotalSegundos, completado)
}
func (f *fakeService) ListRecentHistory(ctx context.Context, perfilID string, limit int32) ([]service.PlaybackSummary, error) {
	return f.listRecentFn(ctx, perfilID, limit)
}

func TestGetPlaybackProgressMapsFields(t *testing.T) {
	ep := "ep-1"
	fake := &fakeService{
		getProgressFn: func(ctx context.Context, perfilID, contenidoID string, episodioID *string) (*service.PlaybackPoint, error) {
			return &service.PlaybackPoint{
				ContenidoID:           "c1",
				EpisodioID:            &ep,
				ProgresoSegundos:      30,
				DuracionTotalSegundos: 100,
				Completado:            false,
				UltimaReproduccionEn:  time.Unix(1700000000, 0).UTC(),
			}, nil
		},
	}
	srv := NewGRPCServer(fake)

	req := &pb.GetPlaybackProgressRequest{PerfilId: "p1", ContenidoId: "c1", EpisodioId: &ep}
	resp, err := srv.(*grpcServer).GetPlaybackProgress(context.Background(), req)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if resp.ContenidoId != "c1" {
		t.Errorf("expected contenido_id=c1, got %q", resp.ContenidoId)
	}
	if resp.ProgresoSegundos != 30 {
		t.Errorf("expected progreso=30, got %d", resp.ProgresoSegundos)
	}
	if resp.DuracionTotalSegundos != 100 {
		t.Errorf("expected duracion=100, got %d", resp.DuracionTotalSegundos)
	}
	if resp.EpisodioId == nil || *resp.EpisodioId != "ep-1" {
		t.Errorf("expected episodio_id=ep-1, got %v", resp.EpisodioId)
	}
	if resp.UltimaReproduccionEn == "" {
		t.Errorf("expected non-empty timestamp")
	}
}

func TestGetPlaybackProgressWithoutEpisodeOrTimestamp(t *testing.T) {
	fake := &fakeService{
		getProgressFn: func(ctx context.Context, perfilID, contenidoID string, episodioID *string) (*service.PlaybackPoint, error) {
			return &service.PlaybackPoint{
				ContenidoID:      "c1",
				ProgresoSegundos: 0,
				Completado:       false,
			}, nil
		},
	}
	srv := NewGRPCServer(fake)

	resp, err := srv.(*grpcServer).GetPlaybackProgress(context.Background(), &pb.GetPlaybackProgressRequest{PerfilId: "p1", ContenidoId: "c1"})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if resp.EpisodioId != nil {
		t.Errorf("expected nil episode id, got %v", resp.EpisodioId)
	}
	if resp.UltimaReproduccionEn != "" {
		t.Errorf("expected empty timestamp, got %q", resp.UltimaReproduccionEn)
	}
}

func TestGetPlaybackProgressPropagatesError(t *testing.T) {
	fake := &fakeService{
		getProgressFn: func(ctx context.Context, perfilID, contenidoID string, episodioID *string) (*service.PlaybackPoint, error) {
			return nil, errors.New("boom")
		},
	}
	srv := NewGRPCServer(fake)

	_, err := srv.(*grpcServer).GetPlaybackProgress(context.Background(), &pb.GetPlaybackProgressRequest{PerfilId: "p1", ContenidoId: "c1"})
	if err == nil || err.Error() != "boom" {
		t.Fatalf("expected boom, got %v", err)
	}
}

func TestListRecentHistoryMapsSummaries(t *testing.T) {
	ep := "ep-2"
	fake := &fakeService{
		listRecentFn: func(ctx context.Context, perfilID string, limit int32) ([]service.PlaybackSummary, error) {
			return []service.PlaybackSummary{
				{
					ContenidoID:           "c1",
					EpisodioID:            &ep,
					ProgresoSegundos:      10,
					DuracionTotalSegundos: 100,
					Completado:            true,
					UltimaReproduccionEn:  time.Unix(1700000000, 0).UTC(),
				},
				{
					ContenidoID: "c2",
					Completado:  false,
				},
			}, nil
		},
	}
	srv := NewGRPCServer(fake)

	resp, err := srv.(*grpcServer).ListRecentHistory(context.Background(), &pb.ListRecentHistoryRequest{PerfilId: "p1", Limit: 5})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if len(resp.Historial) != 2 {
		t.Fatalf("expected 2 items, got %d", len(resp.Historial))
	}
	if resp.Historial[0].ContenidoId != "c1" || resp.Historial[0].ProgresoSegundos != 10 {
		t.Errorf("unexpected first item: %+v", resp.Historial[0])
	}
	if resp.Historial[0].EpisodioId == nil || *resp.Historial[0].EpisodioId != "ep-2" {
		t.Errorf("expected episode ep-2, got %v", resp.Historial[0].EpisodioId)
	}
	if resp.Historial[1].EpisodioId != nil {
		t.Errorf("expected nil episode for second, got %v", resp.Historial[1].EpisodioId)
	}
	if resp.Historial[1].UltimaReproduccionEn != "" {
		t.Errorf("expected empty timestamp for second, got %q", resp.Historial[1].UltimaReproduccionEn)
	}
}

func TestListRecentHistoryPropagatesError(t *testing.T) {
	fake := &fakeService{
		listRecentFn: func(ctx context.Context, perfilID string, limit int32) ([]service.PlaybackSummary, error) {
			return nil, errors.New("db down")
		},
	}
	srv := NewGRPCServer(fake)

	_, err := srv.(*grpcServer).ListRecentHistory(context.Background(), &pb.ListRecentHistoryRequest{PerfilId: "p1", Limit: 5})
	if err == nil || err.Error() != "db down" {
		t.Fatalf("expected db down, got %v", err)
	}
}

func TestSaveProgressMapsResponse(t *testing.T) {
	fake := &fakeService{
		saveProgressFn: func(ctx context.Context, perfilID, contenidoID string, episodioID *string, progresoSegundos int32, duracionTotalSegundos int32, completado bool) (string, error) {
			return "hist-id-1", nil
		},
	}
	srv := NewGRPCServer(fake)

	resp, err := srv.(*grpcServer).SaveProgress(context.Background(), &pb.SaveProgressRequest{PerfilId: "p1", ContenidoId: "c1", ProgresoSegundos: 60, DuracionTotalSegundos: 600})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if !resp.Success || resp.Id != "hist-id-1" {
		t.Errorf("unexpected response: %+v", resp)
	}
}

func TestSaveProgressPropagatesError(t *testing.T) {
	fake := &fakeService{
		saveProgressFn: func(ctx context.Context, perfilID, contenidoID string, episodioID *string, progresoSegundos int32, duracionTotalSegundos int32, completado bool) (string, error) {
			return "", errors.New("nope")
		},
	}
	srv := NewGRPCServer(fake)

	_, err := srv.(*grpcServer).SaveProgress(context.Background(), &pb.SaveProgressRequest{PerfilId: "p1", ContenidoId: "c1", ProgresoSegundos: 60})
	if err == nil || err.Error() != "nope" {
		t.Fatalf("expected nope, got %v", err)
	}
}
