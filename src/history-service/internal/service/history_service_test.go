package service

import (
	"context"
	"errors"
	"testing"
	"time"

	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"

	"history-service/internal/repository"
)

type fakeRepo struct {
	getProgressFn func(context.Context, string, string, *string) (*repository.HistorialReproduccion, error)
	upsertFn      func(context.Context, string, string, *string, int32, int32, bool) (string, error)
	listRecentFn  func(context.Context, string, int32) ([]repository.HistorialReproduccion, error)
	lastLimit     int32
}

func (f *fakeRepo) UpsertProgress(ctx context.Context, perfilID, contenidoID string, episodioID *string, progresoSegundos int32, duracionTotalSegundos int32, completado bool) (string, error) {
	return f.upsertFn(ctx, perfilID, contenidoID, episodioID, progresoSegundos, duracionTotalSegundos, completado)
}

func (f *fakeRepo) GetProgress(ctx context.Context, perfilID, contenidoID string, episodioID *string) (*repository.HistorialReproduccion, error) {
	return f.getProgressFn(ctx, perfilID, contenidoID, episodioID)
}

func (f *fakeRepo) ListRecent(ctx context.Context, perfilID string, limit int32) ([]repository.HistorialReproduccion, error) {
	f.lastLimit = limit
	return f.listRecentFn(ctx, perfilID, limit)
}

func TestGetPlaybackProgressReturnsDefaultWhenMissing(t *testing.T) {
	repo := &fakeRepo{
		getProgressFn: func(context.Context, string, string, *string) (*repository.HistorialReproduccion, error) {
			return nil, nil
		},
	}
	svc := &HistoryService{repo: repo}
	episodeID := "episode-1"

	result, err := svc.GetPlaybackProgress(context.Background(), "profile-1", "content-1", &episodeID)
	if err != nil {
		t.Fatalf("expected nil error, got %v", err)
	}
	if result == nil || result.ContenidoID != "content-1" || result.EpisodioID == nil || *result.EpisodioID != "episode-1" || result.Completado {
		t.Fatalf("unexpected result: %#v", result)
	}
}

func TestGetPlaybackProgressValidatesRequiredFields(t *testing.T) {
	svc := &HistoryService{repo: &fakeRepo{}}

	_, err := svc.GetPlaybackProgress(context.Background(), "", "content-1", nil)
	if status.Code(err) != codes.InvalidArgument {
		t.Fatalf("expected invalid argument, got %v", err)
	}
}

func TestSaveProgressReturnsInternalErrorOnRepoFailure(t *testing.T) {
	repo := &fakeRepo{
		upsertFn: func(context.Context, string, string, *string, int32, int32, bool) (string, error) {
			return "", errors.New("db down")
		},
	}
	svc := &HistoryService{repo: repo}

	_, err := svc.SaveProgress(context.Background(), "profile-1", "content-1", nil, 120, 3600, false)
	if status.Code(err) != codes.Internal {
		t.Fatalf("expected internal error, got %v", err)
	}
}

func TestSaveProgressValidatesNegativeProgress(t *testing.T) {
	svc := &HistoryService{repo: &fakeRepo{}}

	_, err := svc.SaveProgress(context.Background(), "profile-1", "content-1", nil, -1, 3600, false)
	if status.Code(err) != codes.InvalidArgument {
		t.Fatalf("expected invalid argument, got %v", err)
	}
}

func TestListRecentHistoryUsesDefaultLimitAndMapsResults(t *testing.T) {
	repo := &fakeRepo{
		listRecentFn: func(context.Context, string, int32) ([]repository.HistorialReproduccion, error) {
			return []repository.HistorialReproduccion{{ContenidoID: "content-1", ProgresoSegundos: 120, Completado: false, UltimaReproduccionEn: time.Unix(123, 0)}}, nil
		},
	}
	svc := &HistoryService{repo: repo}

	results, err := svc.ListRecentHistory(context.Background(), "profile-1", 0)
	if err != nil {
		t.Fatalf("expected nil error, got %v", err)
	}
	if repo.lastLimit != 5 {
		t.Fatalf("expected default limit 5, got %d", repo.lastLimit)
	}
	if len(results) != 1 || results[0].ContenidoID != "content-1" {
		t.Fatalf("unexpected results: %#v", results)
	}
}

func TestListRecentHistoryRejectsEmptyPerfilID(t *testing.T) {
	svc := &HistoryService{repo: &fakeRepo{}}
	_, err := svc.ListRecentHistory(context.Background(), "", 5)
	if status.Code(err) != codes.InvalidArgument {
		t.Fatalf("expected InvalidArgument, got %v", err)
	}
}

func TestListRecentHistoryUsesDefaultLimitForTooLarge(t *testing.T) {
	repo := &fakeRepo{
		listRecentFn: func(context.Context, string, int32) ([]repository.HistorialReproduccion, error) {
			return nil, nil
		},
	}
	svc := &HistoryService{repo: repo}
	_, _ = svc.ListRecentHistory(context.Background(), "p1", 100)
	if repo.lastLimit != 5 {
		t.Fatalf("expected default limit 5, got %d", repo.lastLimit)
	}
}

func TestListRecentHistoryPropagatesInternalError(t *testing.T) {
	repo := &fakeRepo{
		listRecentFn: func(context.Context, string, int32) ([]repository.HistorialReproduccion, error) {
			return nil, errors.New("db down")
		},
	}
	svc := &HistoryService{repo: repo}
	_, err := svc.ListRecentHistory(context.Background(), "p1", 5)
	if status.Code(err) != codes.Internal {
		t.Fatalf("expected Internal, got %v", err)
	}
}

func TestSaveProgressRequiresPerfilID(t *testing.T) {
	svc := &HistoryService{repo: &fakeRepo{}}
	_, err := svc.SaveProgress(context.Background(), "", "c1", nil, 10, 100, false)
	if status.Code(err) != codes.InvalidArgument {
		t.Fatalf("expected InvalidArgument, got %v", err)
	}
}

func TestSaveProgressRequiresContenidoID(t *testing.T) {
	svc := &HistoryService{repo: &fakeRepo{}}
	_, err := svc.SaveProgress(context.Background(), "p1", "", nil, 10, 100, false)
	if status.Code(err) != codes.InvalidArgument {
		t.Fatalf("expected InvalidArgument, got %v", err)
	}
}

func TestSaveProgressSuccessReturnsID(t *testing.T) {
	repo := &fakeRepo{
		upsertFn: func(context.Context, string, string, *string, int32, int32, bool) (string, error) {
			return "hist-1", nil
		},
	}
	svc := &HistoryService{repo: repo}
	id, err := svc.SaveProgress(context.Background(), "p1", "c1", nil, 30, 300, false)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if id != "hist-1" {
		t.Fatalf("expected id=hist-1, got %q", id)
	}
}

func TestGetPlaybackProgressReturnsRepoData(t *testing.T) {
	timestamp := time.Unix(1700000000, 0).UTC()
	repo := &fakeRepo{
		getProgressFn: func(context.Context, string, string, *string) (*repository.HistorialReproduccion, error) {
			return &repository.HistorialReproduccion{
				ContenidoID:           "c1",
				ProgresoSegundos:      42,
				DuracionTotalSegundos: 200,
				Completado:            true,
				UltimaReproduccionEn:  timestamp,
			}, nil
		},
	}
	svc := &HistoryService{repo: repo}
	pt, err := svc.GetPlaybackProgress(context.Background(), "p1", "c1", nil)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if pt.ContenidoID != "c1" || pt.ProgresoSegundos != 42 || !pt.Completado {
		t.Errorf("unexpected pt: %+v", pt)
	}
	if !pt.UltimaReproduccionEn.Equal(timestamp) {
		t.Errorf("expected timestamp=%v, got %v", timestamp, pt.UltimaReproduccionEn)
	}
}

func TestGetPlaybackProgressPropagatesInternalError(t *testing.T) {
	repo := &fakeRepo{
		getProgressFn: func(context.Context, string, string, *string) (*repository.HistorialReproduccion, error) {
			return nil, errors.New("db down")
		},
	}
	svc := &HistoryService{repo: repo}
	_, err := svc.GetPlaybackProgress(context.Background(), "p1", "c1", nil)
	if status.Code(err) != codes.Internal {
		t.Fatalf("expected Internal, got %v", err)
	}
}

func TestGetPlaybackProgressRequiresContenidoID(t *testing.T) {
	svc := &HistoryService{repo: &fakeRepo{}}
	_, err := svc.GetPlaybackProgress(context.Background(), "p1", "", nil)
	if status.Code(err) != codes.InvalidArgument {
		t.Fatalf("expected InvalidArgument, got %v", err)
	}
}
