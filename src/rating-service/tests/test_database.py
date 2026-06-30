"""Tests for rating-service Database class.

We mock psycopg to exercise the connection and query paths without
requiring a real PostgreSQL.
"""

import unittest
from unittest.mock import patch, MagicMock


class DatabaseTests(unittest.TestCase):
    def test_ctor_stores_dsn(self):
        from app.repositories.database import Database

        db = Database("host=x port=5432")
        self.assertEqual(db._dsn, "host=x port=5432")

    def test_wait_until_ready_returns_after_successful_connect(self):
        from app.repositories.database import Database

        with patch("app.repositories.database.psycopg.connect") as mock_connect:
            conn = MagicMock()
            conn.__enter__.return_value = conn
            conn.cursor.return_value.__enter__.return_value.execute.return_value = None
            mock_connect.return_value = conn

            Database("dsn").wait_until_ready(timeout_seconds=1)

            self.assertGreaterEqual(mock_connect.call_count, 1)

    def test_wait_until_ready_raises_after_timeout(self):
        from app.repositories.database import Database

        with patch("app.repositories.database.psycopg.connect") as mock_connect:
            mock_connect.side_effect = RuntimeError("nope")
            with patch("app.repositories.database.time.sleep", return_value=None):
                with self.assertRaises(RuntimeError):
                    Database("dsn").wait_until_ready(timeout_seconds=1)

    def test_fetch_one_returns_row(self):
        from app.repositories.database import Database

        with patch("app.repositories.database.psycopg.connect") as mock_connect:
            cursor = MagicMock()
            cursor.fetchone.return_value = {"id": 1}
            conn = MagicMock()
            conn.__enter__.return_value = conn
            conn.cursor.return_value.__enter__.return_value = cursor
            mock_connect.return_value = conn

            result = Database("dsn").fetch_one("SELECT 1")

            self.assertEqual(result, {"id": 1})

    def test_fetch_all_returns_list(self):
        from app.repositories.database import Database

        with patch("app.repositories.database.psycopg.connect") as mock_connect:
            cursor = MagicMock()
            cursor.fetchall.return_value = [{"id": 1}, {"id": 2}]
            conn = MagicMock()
            conn.__enter__.return_value = conn
            conn.cursor.return_value.__enter__.return_value = cursor
            mock_connect.return_value = conn

            result = Database("dsn").fetch_all("SELECT 1")

            self.assertEqual(result, [{"id": 1}, {"id": 2}])

    def test_execute_commits(self):
        from app.repositories.database import Database

        with patch("app.repositories.database.psycopg.connect") as mock_connect:
            cursor = MagicMock()
            conn = MagicMock()
            conn.__enter__.return_value = conn
            conn.cursor.return_value.__enter__.return_value = cursor
            mock_connect.return_value = conn

            Database("dsn").execute("DELETE FROM x")

            conn.commit.assert_called_once()


if __name__ == "__main__":
    unittest.main()
