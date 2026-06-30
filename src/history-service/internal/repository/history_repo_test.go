package repository

import (
	"context"
	"database/sql"
	"errors"
	"testing"
	"time"

	"github.com/DATA-DOG/go-sqlmock"
)

func newMockDB(t *testing.T) (*sql.DB, sqlmock.Sqlmock) {
	db, mock, err := sqlmock.New(sqlmock.QueryMatcherOption(sqlmock.QueryMatcherEqual))
	if err != nil {
		t.Fatalf("sqlmock.New: %v", err)
	}
	return db, mock
}

func TestUpsertProgressReturnsID(t *testing.T) {
	db, mock := newMockDB(t)
	defer db.Close()
	ep := "ep-1"
	mock.ExpectQuery(`SELECT upsert_historial_reproduccion($1, $2, $3, $4, $5)`).
		WithArgs("p1", "c1", &ep, 60, false).
		WillReturnRows(sqlmock.NewRows([]string{"id"}).AddRow("hist-1"))

	repo := NewHistoryRepo(db)
	id, err := repo.UpsertProgress(context.Background(), "p1", "c1", &ep, 60, 300, false)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if id != "hist-1" {
		t.Errorf("expected hist-1, got %q", id)
	}
	if err := mock.ExpectationsWereMet(); err != nil {
		t.Errorf("mock expectations: %v", err)
	}
}

func TestUpsertProgressWithDurationRunsUpdate(t *testing.T) {
	db, mock := newMockDB(t)
	defer db.Close()
	mock.ExpectQuery(`SELECT upsert_historial_reproduccion($1, $2, $3, $4, $5)`).
		WithArgs("p1", "c1", (*string)(nil), 0, true).
		WillReturnRows(sqlmock.NewRows([]string{"id"}).AddRow("hist-2"))
	mock.ExpectExec(`UPDATE historial_reproduccion SET duracion_total_segundos = GREATEST(duracion_total_segundos, $1)
			 WHERE id = $2`).
		WithArgs(500, "hist-2").
		WillReturnResult(sqlmock.NewResult(0, 1))

	repo := NewHistoryRepo(db)
	id, err := repo.UpsertProgress(context.Background(), "p1", "c1", nil, 0, 500, true)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if id != "hist-2" {
		t.Errorf("expected hist-2, got %q", id)
	}
	if err := mock.ExpectationsWereMet(); err != nil {
		t.Errorf("mock expectations: %v", err)
	}
}

func TestUpsertProgressQueryError(t *testing.T) {
	db, mock := newMockDB(t)
	defer db.Close()
	mock.ExpectQuery(`SELECT upsert_historial_reproduccion($1, $2, $3, $4, $5)`).
		WithArgs("p1", "c1", (*string)(nil), 0, false).
		WillReturnError(errors.New("query failed"))

	repo := NewHistoryRepo(db)
	_, err := repo.UpsertProgress(context.Background(), "p1", "c1", nil, 0, 0, false)
	if err == nil {
		t.Fatal("expected error")
	}
}

func TestGetProgressReturnsRecord(t *testing.T) {
	db, mock := newMockDB(t)
	defer db.Close()
	timestamp := time.Unix(1700000000, 0).UTC()
	mock.ExpectQuery(`SELECT id, progreso_segundos, duracion_total_segundos, completado, ultima_reproduccion_en
		 FROM consultar_progreso($1, $2, $3)`).
		WithArgs("p1", "c1", (*string)(nil)).
		WillReturnRows(sqlmock.NewRows([]string{"id", "progreso_segundos", "duracion_total_segundos", "completado", "ultima_reproduccion_en"}).
			AddRow("hist-1", 30, 100, false, timestamp))

	repo := NewHistoryRepo(db)
	h, err := repo.GetProgress(context.Background(), "p1", "c1", nil)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if h == nil || h.ID != "hist-1" || h.ProgresoSegundos != 30 {
		t.Errorf("unexpected h: %+v", h)
	}
	if h.ContenidoID != "c1" || h.PerfilID != "p1" {
		t.Errorf("expected perfil/contenido populated, got %+v", h)
	}
}

func TestGetProgressReturnsNilOnNoRows(t *testing.T) {
	db, mock := newMockDB(t)
	defer db.Close()
	mock.ExpectQuery(`SELECT id, progreso_segundos, duracion_total_segundos, completado, ultima_reproduccion_en
		 FROM consultar_progreso($1, $2, $3)`).
		WithArgs("p1", "c1", (*string)(nil)).
		WillReturnError(sql.ErrNoRows)

	repo := NewHistoryRepo(db)
	h, err := repo.GetProgress(context.Background(), "p1", "c1", nil)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if h != nil {
		t.Errorf("expected nil, got %+v", h)
	}
}

func TestGetProgressPropagatesError(t *testing.T) {
	db, mock := newMockDB(t)
	defer db.Close()
	mock.ExpectQuery(`SELECT id, progreso_segundos, duracion_total_segundos, completado, ultima_reproduccion_en
		 FROM consultar_progreso($1, $2, $3)`).
		WithArgs("p1", "c1", (*string)(nil)).
		WillReturnError(errors.New("boom"))

	repo := NewHistoryRepo(db)
	_, err := repo.GetProgress(context.Background(), "p1", "c1", nil)
	if err == nil || err.Error() != "boom" {
		t.Fatalf("expected boom, got %v", err)
	}
}

func TestListRecentReturnsRows(t *testing.T) {
	db, mock := newMockDB(t)
	defer db.Close()
	timestamp := time.Unix(1700000000, 0).UTC()
	mock.ExpectQuery(`SELECT id, contenido_id, episodio_id, progreso_segundos, duracion_total_segundos, completado, ultima_reproduccion_en
		 FROM listar_historial_reciente($1, $2)`).
		WithArgs("p1", int32(5)).
		WillReturnRows(sqlmock.NewRows([]string{"id", "contenido_id", "episodio_id", "progreso_segundos", "duracion_total_segundos", "completado", "ultima_reproduccion_en"}).
			AddRow("h1", "c1", nil, 30, 100, false, timestamp).
			AddRow("h2", "c2", nil, 60, 200, true, timestamp))

	repo := NewHistoryRepo(db)
	results, err := repo.ListRecent(context.Background(), "p1", 5)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if len(results) != 2 {
		t.Fatalf("expected 2 rows, got %d", len(results))
	}
	if results[0].ContenidoID != "c1" || results[0].PerfilID != "p1" {
		t.Errorf("unexpected first row: %+v", results[0])
	}
}

func TestListRecentEmptyReturnsEmptySlice(t *testing.T) {
	db, mock := newMockDB(t)
	defer db.Close()
	mock.ExpectQuery(`SELECT id, contenido_id, episodio_id, progreso_segundos, duracion_total_segundos, completado, ultima_reproduccion_en
		 FROM listar_historial_reciente($1, $2)`).
		WithArgs("p1", int32(5)).
		WillReturnRows(sqlmock.NewRows([]string{"id", "contenido_id", "episodio_id", "progreso_segundos", "duracion_total_segundos", "completado", "ultima_reproduccion_en"}))

	repo := NewHistoryRepo(db)
	results, err := repo.ListRecent(context.Background(), "p1", 5)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if results == nil {
		t.Fatal("expected empty slice, got nil")
	}
	if len(results) != 0 {
		t.Errorf("expected 0 rows, got %d", len(results))
	}
}

func TestListRecentQueryError(t *testing.T) {
	db, mock := newMockDB(t)
	defer db.Close()
	mock.ExpectQuery(`SELECT id, contenido_id, episodio_id, progreso_segundos, duracion_total_segundos, completado, ultima_reproduccion_en
		 FROM listar_historial_reciente($1, $2)`).
		WithArgs("p1", int32(5)).
		WillReturnError(errors.New("query failed"))

	repo := NewHistoryRepo(db)
	_, err := repo.ListRecent(context.Background(), "p1", 5)
	if err == nil {
		t.Fatal("expected error")
	}
}
