"""Lightweight JSON logger for Python services.

Emits one-line records compatible with Filebeat + Logstash ingestion.
Designed to be a drop-in replacement for `print` / `logging` so that
downstream services can ingest structured logs without depending on
`structlog` (which is not in the project today).

Usage:

    from app.common.logger import logger
    logger.set_context("RatingService")
    logger.info("rating stored", {"profile_id": profile_id, "content_id": content_id})
    logger.error("db down", {"table": "calificaciones"})

Output (stdout, single JSON line per call):

    {"ts":"2026-06-26T15:30:00.000Z","level":"info","msg":"rating
    stored","context":"RatingService","service":"rating-service","profile_id":"..."}
"""

from __future__ import annotations

import json
import logging
import os
import socket
import sys
import time
from typing import Any

_LEVELS: dict[str, int] = {
    "debug": logging.DEBUG,
    "info": logging.INFO,
    "warning": logging.WARNING,
    "error": logging.ERROR,
}

_SERVICES = {
    "rating-service": "rating-service",
    "recommendation-service": "recommendation-service",
}

_SERVICE_NAME = os.getenv("SERVICE_NAME") or _SERVICES.get(
    os.getenv("PROJECT_NAME", ""), "quetxal-service"
)
_HOSTNAME = os.getenv("HOSTNAME") or socket.gethostname()
_MIN_LEVEL = _LEVELS.get(os.getenv("LOG_LEVEL", "info").lower(), logging.INFO)


def _serialize(value: Any) -> Any:
    if isinstance(value, BaseException):
        return {
            "name": type(value).__name__,
            "message": str(value),
            "stack": getattr(value, "stack", None),
        }
    return value


def _emit(level: str, msg: str, fields: dict[str, Any], context: str) -> None:
    if _LEVELS[level] < _MIN_LEVEL:
        return
    record = {
        "ts": time.strftime("%Y-%m-%dT%H:%M:%S", time.gmtime())
        + f".{int((time.time() % 1) * 1000):03d}Z",
        "level": level,
        "msg": msg,
        "context": context,
        "service": _SERVICE_NAME,
        "host": _HOSTNAME,
        "pid": os.getpid(),
    }
    for key, value in fields.items():
        record[key] = _serialize(value)
    out = json.dumps(record, default=str)
    if level in ("error", "warning"):
        sys.stderr.write(out + "\n")
    else:
        sys.stdout.write(out + "\n")


class JsonLogger:
    def __init__(self) -> None:
        self._context = "App"

    def set_context(self, context: str) -> None:
        self._context = context

    def with_context(self, context: str) -> "JsonLogger":
        child = JsonLogger()
        child._context = context
        return child

    def debug(self, msg: str, fields: dict[str, Any] | None = None) -> None:
        _emit("debug", msg, fields or {}, self._context)

    def info(self, msg: str, fields: dict[str, Any] | None = None) -> None:
        _emit("info", msg, fields or {}, self._context)

    def warning(self, msg: str, fields: dict[str, Any] | None = None) -> None:
        _emit("warning", msg, fields or {}, self._context)

    def error(self, msg: str, fields: dict[str, Any] | None = None) -> None:
        _emit("error", msg, fields or {}, self._context)

    def warn(self, msg: str, fields: dict[str, Any] | None = None) -> None:
        self.warning(msg, fields)


logger = JsonLogger()
