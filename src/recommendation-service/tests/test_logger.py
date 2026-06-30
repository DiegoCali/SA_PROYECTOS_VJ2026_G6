"""Tests for the JSON logger.

Exercises all log levels, context handling, child loggers, the
exception serializer, the level threshold, and stream routing
(stdout vs stderr) so coverage reaches 100% on the module.
"""

import importlib
import io
import json
import logging
import os
import sys
import unittest
from contextlib import redirect_stdout, redirect_stderr


def _reload_logger(env):
    """Reload app.common.logger with the given env vars active.

    The module reads SERVICE_NAME, PROJECT_NAME, HOSTNAME, LOG_LEVEL
    at import time, so each scenario needs a fresh import under the
    target env to exercise the right code path.
    """
    sys.modules.pop("app.common.logger", None)
    saved = {k: os.environ.get(k) for k in env}
    cleared = [k for k in list(os.environ) if k not in env]
    cleared_snapshot = {k: os.environ.pop(k) for k in cleared}
    try:
        for k, v in env.items():
            os.environ[k] = v
        import app.common.logger as logger_mod

        return logger_mod
    finally:
        for k, v in cleared_snapshot.items():
            os.environ[k] = v
        for k in env:
            os.environ.pop(k, None)
        for k, v in saved.items():
            if v is not None:
                os.environ[k] = v


class JsonLoggerTests(unittest.TestCase):
    def _capture(self, logger_mod, level, msg, fields=None):
        out, err = io.StringIO(), io.StringIO()
        with redirect_stdout(out), redirect_stderr(err):
            getattr(logger_mod.logger, level)(msg, fields or {})
        return out.getvalue(), err.getvalue()

    def test_info_writes_to_stdout_with_context(self):
        logger_mod = _reload_logger(
            {
                "LOG_LEVEL": "debug",
                "SERVICE_NAME": "recommendation-service",
                "HOSTNAME": "test-host",
            }
        )
        out, err = self._capture(logger_mod, "info", "hello", {"k": "v"})

        self.assertEqual(err, "")
        record = json.loads(out.strip())
        self.assertEqual(record["level"], "info")
        self.assertEqual(record["msg"], "hello")
        self.assertEqual(record["context"], "App")
        self.assertEqual(record["service"], "recommendation-service")
        self.assertEqual(record["host"], "test-host")
        self.assertEqual(record["k"], "v")
        self.assertIn("ts", record)
        self.assertIn("pid", record)

    def test_set_context_changes_default_context(self):
        logger_mod = _reload_logger(
            {
                "LOG_LEVEL": "debug",
                "SERVICE_NAME": "recommendation-service",
                "HOSTNAME": "test-host",
            }
        )
        logger_mod.logger.set_context("RatingService")
        out, _ = self._capture(logger_mod, "info", "msg")

        record = json.loads(out.strip())
        self.assertEqual(record["context"], "RatingService")

    def test_with_context_returns_child_logger_with_own_context(self):
        logger_mod = _reload_logger(
            {
                "LOG_LEVEL": "debug",
                "SERVICE_NAME": "recommendation-service",
                "HOSTNAME": "test-host",
            }
        )
        parent = logger_mod.logger
        child = parent.with_context("ChildCtx")

        self.assertIsNot(child, parent)
        self.assertEqual(child._context, "ChildCtx")

        # Parent context unchanged.
        out_parent, _ = self._capture(logger_mod, "info", "from-parent")
        self.assertEqual(json.loads(out_parent.strip())["context"], "App")

        # Child carries its own context.
        out_child = io.StringIO()
        with redirect_stdout(out_child):
            child.info("from-child")
        self.assertEqual(
            json.loads(out_child.getvalue().strip())["context"], "ChildCtx"
        )

    def test_warning_and_error_go_to_stderr(self):
        logger_mod = _reload_logger(
            {
                "LOG_LEVEL": "debug",
                "SERVICE_NAME": "recommendation-service",
                "HOSTNAME": "test-host",
            }
        )
        out_w, err_w = self._capture(logger_mod, "warning", "w")
        out_e, err_e = self._capture(logger_mod, "error", "e")

        self.assertEqual(out_w, "")
        self.assertIn('"level": "warning"', err_w)
        self.assertEqual(out_e, "")
        self.assertIn('"level": "error"', err_e)

    def test_debug_written_when_level_allows(self):
        logger_mod = _reload_logger(
            {
                "LOG_LEVEL": "debug",
                "SERVICE_NAME": "recommendation-service",
                "HOSTNAME": "test-host",
            }
        )
        out, _ = self._capture(logger_mod, "debug", "dmsg")

        self.assertIn('"level": "debug"', out)
        self.assertIn('"msg": "dmsg"', out)

    def test_debug_filtered_when_level_higher(self):
        logger_mod = _reload_logger(
            {
                "LOG_LEVEL": "warning",
                "SERVICE_NAME": "recommendation-service",
                "HOSTNAME": "test-host",
            }
        )
        out, err = self._capture(logger_mod, "debug", "hidden")

        self.assertEqual(out, "")
        self.assertEqual(err, "")

    def test_warn_aliases_warning(self):
        logger_mod = _reload_logger(
            {
                "LOG_LEVEL": "debug",
                "SERVICE_NAME": "recommendation-service",
                "HOSTNAME": "test-host",
            }
        )
        out, err = self._capture(logger_mod, "warn", "wmsg")

        self.assertEqual(out, "")
        self.assertIn('"level": "warning"', err)

    def test_fields_default_to_empty_dict(self):
        logger_mod = _reload_logger(
            {
                "LOG_LEVEL": "debug",
                "SERVICE_NAME": "recommendation-service",
                "HOSTNAME": "test-host",
            }
        )
        out, _ = self._capture(logger_mod, "info", "no-fields")

        record = json.loads(out.strip())
        for key in ("ts", "level", "msg", "context", "service", "host", "pid"):
            self.assertIn(key, record)

    def test_exception_value_is_serialized(self):
        logger_mod = _reload_logger(
            {
                "LOG_LEVEL": "debug",
                "SERVICE_NAME": "recommendation-service",
                "HOSTNAME": "test-host",
            }
        )

        class BoomError(Exception):
            pass

        err = BoomError("kapow")
        out, _ = self._capture(logger_mod, "info", "boom", {"err": err})

        record = json.loads(out.strip())
        self.assertEqual(record["err"]["name"], "BoomError")
        self.assertEqual(record["err"]["message"], "kapow")
        self.assertIsNone(record["err"]["stack"])

    def test_level_falls_back_to_info_for_unknown_string(self):
        logger_mod = _reload_logger(
            {
                "LOG_LEVEL": "nonsense",
                "SERVICE_NAME": "recommendation-service",
                "HOSTNAME": "test-host",
            }
        )
        out, _ = self._capture(logger_mod, "debug", "filtered")

        self.assertEqual(out, "")

    def test_service_name_falls_back_to_default_when_unknown(self):
        logger_mod = _reload_logger(
            {
                "LOG_LEVEL": "info",
                "SERVICE_NAME": "",
                "PROJECT_NAME": "unknown",
                "HOSTNAME": "test-host",
            }
        )
        out, _ = self._capture(logger_mod, "info", "x")

        record = json.loads(out.strip())
        self.assertEqual(record["service"], "quetxal-service")

    def test_service_name_resolved_from_project_name(self):
        logger_mod = _reload_logger(
            {
                "LOG_LEVEL": "info",
                "SERVICE_NAME": "",
                "PROJECT_NAME": "rating-service",
                "HOSTNAME": "test-host",
            }
        )
        out, _ = self._capture(logger_mod, "info", "x")

        record = json.loads(out.strip())
        self.assertEqual(record["service"], "rating-service")

    def test_hostname_falls_back_to_socket(self):
        logger_mod = _reload_logger(
            {
                "LOG_LEVEL": "info",
                "SERVICE_NAME": "recommendation-service",
                "HOSTNAME": "",
            }
        )
        out, _ = self._capture(logger_mod, "info", "x")

        record = json.loads(out.strip())
        self.assertTrue(len(record["host"]) > 0)


if __name__ == "__main__":
    unittest.main()
