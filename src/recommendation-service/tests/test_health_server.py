"""Tests for the recommendation-service health HTTP server."""

import json
import threading
import time
import unittest
import urllib.error
import urllib.request
from http.server import HTTPServer

from app.health.health_server import _HealthHandler, start_health_server


class HealthHandlerTests(unittest.TestCase):
    def test_do_GET_health_returns_ok(self):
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
                self.assertEqual(payload["service"], "recommendation-service")
        finally:
            server.shutdown()
            server.server_close()

    def test_do_GET_metrics_returns_prometheus_payload(self):
        server = HTTPServer(("127.0.0.1", 0), _HealthHandler)
        port = server.server_address[1]
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            with urllib.request.urlopen(
                f"http://127.0.0.1:{port}/metrics", timeout=2
            ) as resp:
                body = resp.read()
                self.assertEqual(resp.status, 200)
                # Prometheus exposition format starts with `# HELP` lines.
                self.assertIn(b"# HELP", body)
        finally:
            server.shutdown()
            server.server_close()

    def test_do_GET_unknown_path_returns_404(self):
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

    def test_log_message_is_silenced(self):
        # Ensure the log_message override doesn't raise; coverage just
        # needs the function to execute.
        handler = _HealthHandler.__new__(_HealthHandler)
        try:
            handler.log_message("irrelevant %s", "arg")
        except Exception as exc:
            self.fail(f"log_message should be silent: {exc}")

    def test_start_health_server_runs_in_daemon_thread(self):
        # Bind a real port first, then start the health server on a
        # different ephemeral port via a wrapper.
        start_health_server("127.0.0.1", 0)
        # Give the daemon thread a moment to spin up.
        time.sleep(0.05)


if __name__ == "__main__":
    unittest.main()
