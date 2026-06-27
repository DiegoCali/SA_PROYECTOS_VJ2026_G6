"""Tests for recommendation-service settings/config."""

import importlib
import os
import sys
import unittest


class SettingsTests(unittest.TestCase):
    def setUp(self):
        self._old = os.environ.copy()
        for key in (
            "DB_HOST",
            "DB_PORT",
            "DB_USER",
            "DB_PASSWORD",
            "DB_NAME",
            "GRPC_HOST",
            "GRPC_PORT",
            "PORT",
            "HISTORY_SERVICE_HOST",
            "HISTORY_SERVICE_PORT",
            "RATING_SERVICE_HOST",
            "RATING_SERVICE_PORT",
            "CATALOG_SERVICE_HOST",
            "CATALOG_SERVICE_PORT",
        ):
            os.environ.pop(key, None)

    def tearDown(self):
        os.environ.clear()
        os.environ.update(self._old)

    def _reload(self):
        if "app.config" in sys.modules:
            importlib.reload(sys.modules["app.config"])
        else:
            importlib.import_module("app.config")

    def test_defaults(self):
        self._reload()
        from app.config import settings

        self.assertEqual(settings.db_host, "localhost")
        self.assertEqual(settings.db_name, "recommendation_service_db")
        self.assertEqual(settings.history_service_host, "history-service")
        self.assertEqual(settings.rating_service_host, "rating-service")
        self.assertEqual(settings.catalog_service_host, "catalog-service")

    def test_addresses(self):
        self._reload()
        from app.config import settings

        self.assertEqual(settings.history_addr, "history-service:50057")
        self.assertEqual(settings.rating_addr, "rating-service:50055")
        self.assertEqual(settings.catalog_addr, "catalog-service:50053")

    def test_dsn_contains_connection_fields(self):
        self._reload()
        from app.config import settings

        dsn = settings.dsn
        self.assertIn("host=localhost", dsn)
        self.assertIn("dbname=recommendation_service_db", dsn)


if __name__ == "__main__":
    unittest.main()
