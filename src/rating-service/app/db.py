from __future__ import annotations

import time
from typing import Any, Iterable

import psycopg
from psycopg.rows import dict_row


class Database:
    def __init__(self, dsn: str):
        self._dsn = dsn

    def wait_until_ready(self, timeout_seconds: int = 30) -> None:
        deadline = time.time() + timeout_seconds
        last_error: Exception | None = None

        while time.time() < deadline:
            try:
                with psycopg.connect(self._dsn) as conn:
                    with conn.cursor() as cur:
                        cur.execute("SELECT 1")
                    return
            except Exception as error:  # pragma: no cover - startup retry path
                last_error = error
                time.sleep(1)

        raise RuntimeError(f"No se pudo conectar a PostgreSQL: {last_error}")

    def fetch_one(self, query: str, params: Iterable[Any] = ()) -> dict[str, Any] | None:
        with psycopg.connect(self._dsn, row_factory=dict_row) as conn:
            with conn.cursor() as cur:
                cur.execute(query, tuple(params))
                return cur.fetchone()

    def fetch_all(self, query: str, params: Iterable[Any] = ()) -> list[dict[str, Any]]:
        with psycopg.connect(self._dsn, row_factory=dict_row) as conn:
            with conn.cursor() as cur:
                cur.execute(query, tuple(params))
                return list(cur.fetchall())

    def execute(self, query: str, params: Iterable[Any] = ()) -> None:
        with psycopg.connect(self._dsn) as conn:
            with conn.cursor() as cur:
                cur.execute(query, tuple(params))
            conn.commit()
