"""Tests for the Prometheus metrics helper."""

import unittest

from prometheus_client import CONTENT_TYPE_LATEST

from app.metrics import content_type, metrics_response


class MetricsTests(unittest.TestCase):
    def test_content_type_returns_prometheus_content_type(self):
        self.assertEqual(content_type(), CONTENT_TYPE_LATEST)

    def test_metrics_response_returns_body_and_status(self):
        body, status = metrics_response()

        self.assertEqual(status, 200)
        self.assertIsInstance(body, bytes)
        self.assertTrue(len(body) > 0)

    def test_metrics_response_idempotent_when_collector_already_registered(self):
        # First call registers process collector (or finds it already there).
        metrics_response()
        # Second call should not raise even if collector exists already.
        body, status = metrics_response()

        self.assertEqual(status, 200)
        self.assertIsInstance(body, bytes)


if __name__ == "__main__":
    unittest.main()
