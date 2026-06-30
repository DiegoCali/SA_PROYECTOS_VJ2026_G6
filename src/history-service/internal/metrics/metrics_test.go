package metrics

import (
	"net/http/httptest"
	"strings"
	"testing"
)

func TestHandlerReturnsPrometheusContent(t *testing.T) {
	req := httptest.NewRequest("GET", "/metrics", nil)
	rec := httptest.NewRecorder()

	Handler().ServeHTTP(rec, req)

	if rec.Code != 200 {
		t.Fatalf("expected 200, got %d", rec.Code)
	}
	body := rec.Body.String()
	if !strings.Contains(body, "go_goroutines") {
		t.Errorf("expected go_goroutines metric, got: %s", body[:200])
	}
}
