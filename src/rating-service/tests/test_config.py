"""Tests for the rating-service settings/config."""

import importlib
import os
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
            "HTTP_PORT",
        ):
            os.environ.pop(key, None)

    def tearDown(self):
        os.environ.clear()
        os.environ.update(self._old)

    def _reload_config(self):
        if "app.config" in __import__("sys").modules:
            importlib.reload(__import__("app.config", fromlist=["settings"]))
        else:
            importlib.import_module("app.config")

    def test_defaults_when_no_env(self):
        self._reload_config()
        from app.config import settings

        self.assertEqual(settings.db_host, "localhost")
        self.assertEqual(settings.db_port, 5432)
        self.assertEqual(settings.db_user, "postgres")
        self.assertEqual(settings.db_password, "password")
        self.assertEqual(settings.db_name, "rating_service_db")
        self.assertEqual(settings.grpc_host, "0.0.0.0")
        self.assertEqual(settings.http_port, 3005)

    def test_env_overrides(self):
        os.environ["DB_HOST"] = "db.local"
        os.environ["DB_PORT"] = "6543"
        os.environ["DB_USER"] = "u"
        os.environ["DB_PASSWORD"] = "p"
        os.environ["DB_NAME"] = "n"
        os.environ["GRPC_HOST"] = "127.0.0.1"
        os.environ["GRPC_PORT"] = "50099"
        os.environ["HTTP_PORT"] = "8888"
        self._reload_config()
        from app.config import settings

        self.assertEqual(settings.db_host, "db.local")
        self.assertEqual(settings.db_port, 6543)
        self.assertEqual(settings.grpc_port, 50099)
        self.assertEqual(settings.http_port, 8888)

    def test_dsn_contains_connection_fields(self):
        os.environ["DB_HOST"] = "h"
        os.environ["DB_PORT"] = "1111"
        os.environ["DB_USER"] = "u"
        os.environ["DB_PASSWORD"] = "p"
        os.environ["DB_NAME"] = "n"
        self._reload_config()
        from app.config import settings

        dsn = settings.dsn
        self.assertIn("host=h", dsn)
        self.assertIn("port=1111", dsn)
        self.assertIn("user=u", dsn)
        self.assertIn("password=p", dsn)
        self.assertIn("dbname=n", dsn)


if __name__ == "__main__":
    unittest.main()
