// Package logger provides a lightweight JSON logger that emits
// one-line records compatible with Filebeat + Logstash ingestion. It
// is designed as a drop-in replacement for the default `log` package
// so that history-service (and any other Go service that wants it)
// can ship structured logs without taking on a `zap` / `slog` runtime
// dependency.
//
// Usage:
//
//	import "history-service/internal/logger"
//
//	logger.SetContext("history-service")
//	logger.Info("progress saved", map[string]any{"id": id})
//	logger.Error("db down", map[string]any{"err": err})
package logger

import (
	"encoding/json"
	"fmt"
	"io"
	"os"
	"sync"
	"time"
)

type Level string

const (
	LevelDebug Level = "debug"
	LevelInfo  Level = "info"
	LevelWarn  Level = "warn"
	LevelError Level = "error"
)

var levelOrder = map[Level]int{
	LevelDebug: 10,
	LevelInfo:  20,
	LevelWarn:  30,
	LevelError: 40,
}

var (
	mu         sync.Mutex
	context              = "App"
	minLevel             = levelOrder[parseLevel(os.Getenv("LOG_LEVEL"))]
	service              = os.Getenv("SERVICE_NAME")
	host                 = os.Getenv("HOSTNAME")
	pid                  = os.Getpid()
	out        io.Writer = os.Stdout
	errOut     io.Writer = os.Stderr
	timeLayout           = "2006-01-02T15:04:05.000Z07:00"
)

func init() {
	if service == "" {
		service = "history-service"
	}
	if host == "" {
		host, _ = os.Hostname()
	}
}

func parseLevel(value string) Level {
	switch value {
	case "debug", "DEBUG":
		return LevelDebug
	case "warn", "WARN", "warning":
		return LevelWarn
	case "error", "ERROR":
		return LevelError
	default:
		return LevelInfo
	}
}

// SetContext overrides the default "App" context for the package-level
// logger. Safe to call concurrently.
func SetContext(name string) {
	mu.Lock()
	defer mu.Unlock()
	context = name
}

// WithContext returns a child logger that emits records tagged with
// the given context. The returned logger is a value type; each call
// captures the parent context at construction time.
func WithContext(name string) *ChildLogger {
	return &ChildLogger{context: name}
}

// ChildLogger is a contextualised logger obtained via WithContext.
type ChildLogger struct {
	context string
}

// SetContext overrides the context on an existing child logger.
func (c *ChildLogger) SetContext(name string) { c.context = name }

func (c *ChildLogger) emit(level Level, msg string, fields map[string]any) {
	emit(level, msg, fields, c.context)
}

func (c *ChildLogger) Debug(msg string, fields map[string]any) {
	c.emit(LevelDebug, msg, fields)
}
func (c *ChildLogger) Info(msg string, fields map[string]any) {
	c.emit(LevelInfo, msg, fields)
}
func (c *ChildLogger) Warn(msg string, fields map[string]any) {
	c.emit(LevelWarn, msg, fields)
}
func (c *ChildLogger) Error(msg string, fields map[string]any) {
	c.emit(LevelError, msg, fields)
}

// Info writes an info-level record using the package-level context.
func Info(msg string, fields map[string]any) { emit(LevelInfo, msg, fields, context) }
func Debug(msg string, fields map[string]any) {
	emit(LevelDebug, msg, fields, context)
}
func Warn(msg string, fields map[string]any)  { emit(LevelWarn, msg, fields, context) }
func Error(msg string, fields map[string]any) { emit(LevelError, msg, fields, context) }

func emit(level Level, msg string, fields map[string]any, ctx string) {
	mu.Lock()
	defer mu.Unlock()
	if levelOrder[level] < minLevel {
		return
	}
	record := map[string]any{
		"ts":      time.Now().UTC().Format(timeLayout),
		"level":   string(level),
		"msg":     msg,
		"context": ctx,
		"service": service,
		"host":    host,
		"pid":     pid,
	}
	for k, v := range fields {
		if err, ok := v.(error); ok {
			record[k] = map[string]any{
				"name":    fmt.Sprintf("%T", err),
				"message": err.Error(),
			}
			continue
		}
		record[k] = v
	}
	line, err := json.Marshal(record)
	if err != nil {
		return
	}
	target := out
	if level == LevelWarn || level == LevelError {
		target = errOut
	}
	_, _ = target.Write(append(line, '\n'))
}
