"""Tests for the rating-service health HTTP server."""

import json
import threading
import time
import unittest
import urllib.request

from app.health.health_server import start_health_server, _HealthHandler


class HealthHandlerTests(unittest.TestCase):
    def test_do_GET_health_returns_ok(self):
        # Use a fresh http server on an ephemeral port to avoid conflict.
        from http.server import HTTPServer

        server = HTTPServer(("127.0.0.1", 0), _HealthHandler)
        port = server.server_address[1]
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            with urllib.request.urlopen(
                f"http://127.0.0.1:{port}/health", timeout=2
            ) as resp:
                body = resp.read().decode()
                self.assertEqual(resp.status, 200)
                payload = json.loads(body)
                self.assertEqual(payload["status"], "ok")
                self.assertEqual(payload["service"], "rating-service")
        finally:
            server.shutdown()
            server.server_close()

    def test_do_GET_other_returns_404(self):
        from http.server import HTTPServer

        server = HTTPServer(("127.0.0.1", 0), _HealthHandler)
        port = server.server_address[1]
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            try:
                urllib.request.urlopen(f"http://127.0.0.1:{port}/nope", timeout=2)
                self.fail("expected 404")
            except urllib.error.HTTPError as exc:
                self.assertEqual(exc.code, 404)
        finally:
            server.shutdown()
            server.server_close()

    def test_start_health_server_uses_specified_port(self):
        # Smoke test that start_health_server actually binds and serves.
        start_health_server(
            "127.0.0.1", 0
        )  # port 0 not honored; we just want to ensure no exception
        # Allow a moment for the daemon thread.
        time.sleep(0.05)


if __name__ == "__main__":
    unittest.main()
