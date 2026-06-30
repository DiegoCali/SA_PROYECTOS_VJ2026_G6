"""Health and Prometheus metrics HTTP server for recommendation-service."""

import json
import threading
from http.server import HTTPServer, BaseHTTPRequestHandler

from app.common.logger import logger
from app.metrics import content_type, metrics_response


class _HealthHandler(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path == "/health":
            body = json.dumps(
                {
                    "status": "ok",
                    "service": "recommendation-service",
                    "version": "1.0.0",
                }
            )
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(body.encode())
        elif self.path == "/metrics":
            body, status = metrics_response()
            self.send_response(status)
            self.send_header("Content-Type", content_type())
            self.end_headers()
            self.wfile.write(body)
        else:
            self.send_response(404)
            self.end_headers()

    def log_message(self, format, *args):
        pass


def start_health_server(host: str, port: int) -> None:
    server = HTTPServer((host, port), _HealthHandler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    logger.info(
        "recommendation-service health server running",
        {"host": host, "port": port},
    )
