package logger

import (
	"bytes"
	"encoding/json"
	"io"
	"os"
	"strings"
	"sync"
	"testing"
)

// capture replaces the package-level stdout/stderr writers with
// in-memory buffers for the duration of a test. The returned
// restoration function must be deferred.
func capture(t *testing.T) (*bytes.Buffer, *bytes.Buffer, func()) {
	t.Helper()
	origOut, origErr := out, errOut
	mu.Lock()
	stdoutBuf := &bytes.Buffer{}
	stderrBuf := &bytes.Buffer{}
	out = stdoutBuf
	errOut = stderrBuf
	prevMin := minLevel
	minLevel = levelOrder[LevelDebug]
	mu.Unlock()
	restore := func() {
		mu.Lock()
		out = origOut
		errOut = origErr
		minLevel = prevMin
		mu.Unlock()
	}
	return stdoutBuf, stderrBuf, restore
}

func decode(t *testing.T, raw []byte) map[string]any {
	t.Helper()
	var record map[string]any
	if err := json.Unmarshal(bytes.TrimSpace(raw), &record); err != nil {
		t.Fatalf("invalid JSON %q: %v", string(raw), err)
	}
	return record
}

func TestInfoWritesToStdout(t *testing.T) {
	stdout, stderr, restore := capture(t)
	defer restore()

	var mu sync.Mutex
	mu.Lock()
	context = "TestCtx"
	mu.Unlock()

	Info("hello", map[string]any{"user_id": "u1"})

	mu.Lock()
	lines := strings.Split(strings.TrimSpace(stdout.String()), "\n")
	mu.Unlock()

	if len(lines) != 1 {
		t.Fatalf("expected 1 stdout line, got %d: %q", len(lines), stdout.String())
	}
	record := decode(t, []byte(lines[0]))
	if record["level"] != "info" {
		t.Errorf("expected level=info, got %v", record["level"])
	}
	if record["msg"] != "hello" {
		t.Errorf("expected msg=hello, got %v", record["msg"])
	}
	if record["context"] != "TestCtx" {
		t.Errorf("expected context=TestCtx, got %v", record["context"])
	}
	if record["user_id"] != "u1" {
		t.Errorf("expected user_id=u1, got %v", record["user_id"])
	}
	if _, ok := record["ts"]; !ok {
		t.Errorf("expected ts field")
	}
	if stderr.Len() != 0 {
		t.Errorf("expected empty stderr, got %q", stderr.String())
	}
}

func TestErrorWritesToStderrWithSerializedError(t *testing.T) {
	stdout, stderr, restore := capture(t)
	defer restore()

	mu.Lock()
	context = "TestCtx"
	mu.Unlock()

	Error("boom", map[string]any{"err": &fakeErr{msg: "disk full"}})

	mu.Lock()
	lines := strings.Split(strings.TrimSpace(stderr.String()), "\n")
	mu.Unlock()

	if len(lines) != 1 {
		t.Fatalf("expected 1 stderr line, got %d: %q", len(lines), stderr.String())
	}
	record := decode(t, []byte(lines[0]))
	if record["level"] != "error" {
		t.Errorf("expected level=error, got %v", record["level"])
	}
	errField, ok := record["err"].(map[string]any)
	if !ok {
		t.Fatalf("expected err to be an object, got %T", record["err"])
	}
	if errField["message"] != "disk full" {
		t.Errorf("expected err.message=disk full, got %v", errField["message"])
	}
	if stdout.Len() != 0 {
		t.Errorf("expected empty stdout, got %q", stdout.String())
	}
}

func TestWithContext(t *testing.T) {
	stdout, _, restore := capture(t)
	defer restore()

	child := WithContext("Child")
	child.Info("from child", nil)

	mu.Lock()
	lines := strings.Split(strings.TrimSpace(stdout.String()), "\n")
	mu.Unlock()

	if len(lines) != 1 {
		t.Fatalf("expected 1 line, got %d: %q", len(lines), stdout.String())
	}
	record := decode(t, []byte(lines[0]))
	if record["context"] != "Child" {
		t.Errorf("expected context=Child, got %v", record["context"])
	}
}

func TestLevelFilterHidesDebug(t *testing.T) {
	stdout, _, restore := capture(t)
	defer restore()

	mu.Lock()
	minLevel = levelOrder[LevelInfo]
	mu.Unlock()

	Debug("hidden", nil)
	Info("shown", nil)

	mu.Lock()
	lines := strings.Split(strings.TrimSpace(stdout.String()), "\n")
	mu.Unlock()

	if len(lines) != 1 {
		t.Fatalf("expected 1 line, got %d: %q", len(lines), stdout.String())
	}
	if !strings.Contains(lines[0], "shown") {
		t.Errorf("expected shown line, got %q", lines[0])
	}
}

func TestParseLevel(t *testing.T) {
	cases := map[string]Level{
		"":        LevelInfo,
		"info":    LevelInfo,
		"INFO":    LevelInfo,
		"warn":    LevelWarn,
		"warning": LevelWarn,
		"error":   LevelError,
		"debug":   LevelDebug,
		"unknown": LevelInfo,
	}
	for input, want := range cases {
		if got := parseLevel(input); got != want {
			t.Errorf("parseLevel(%q): want %q, got %q", input, want, got)
		}
	}
}

type fakeErr struct{ msg string }

func (e *fakeErr) Error() string { return e.msg }

// silence unused imports when running with -run
var _ = io.Discard
var _ = os.DevNull
