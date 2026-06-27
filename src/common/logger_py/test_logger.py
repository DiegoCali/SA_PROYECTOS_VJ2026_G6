"""Tests for the shared Python JSON logger."""

import io
import json
import os
import sys
import unittest
from contextlib import redirect_stderr, redirect_stdout


# Allow importing the shared module directly.
sys.path.insert(
    0,
    os.path.abspath(
        os.path.join(
            os.path.dirname(__file__), os.pardir, os.pardir, "common", "logger_py"
        )
    ),
)

import logger as logger_module  # noqa: E402


class JsonLoggerTests(unittest.TestCase):
    def setUp(self) -> None:
        self._prev_level = os.environ.get("LOG_LEVEL", "info")
        os.environ["LOG_LEVEL"] = "debug"
        logger_module._MIN_LEVEL = logger_module._LEVELS["debug"]
        self._stdout = io.StringIO()
        self._stderr = io.StringIO()

    def tearDown(self) -> None:
        os.environ["LOG_LEVEL"] = self._prev_level
        logger_module._MIN_LEVEL = logger_module._LEVELS.get(
            self._prev_level.lower(), logger_module._LEVELS["info"]
        )

    def _capture(self) -> tuple[dict, dict]:
        with redirect_stdout(self._stdout), redirect_stderr(self._stderr):
            log = logger_module.JsonLogger()
            log.set_context("TestCtx")
            log.info("hello", {"user_id": "u1"})
            log.error("boom", {"err": ValueError("disk full")})
        out = self._stdout.getvalue().strip()
        err = self._stderr.getvalue().strip()
        return json.loads(out), json.loads(err)

    def test_info_writes_to_stdout(self) -> None:
        info, _ = self._capture()
        self.assertEqual(info["level"], "info")
        self.assertEqual(info["msg"], "hello")
        self.assertEqual(info["context"], "TestCtx")
        self.assertEqual(info["user_id"], "u1")
        self.assertIn("ts", info)
        self.assertIn("service", info)
        self.assertIn("host", info)
        self.assertIn("pid", info)

    def test_error_writes_to_stderr_with_serialized_exception(self) -> None:
        _, err = self._capture()
        self.assertEqual(err["level"], "error")
        err_field = err["err"]
        self.assertEqual(err_field["name"], "ValueError")
        self.assertEqual(err_field["message"], "disk full")

    def test_with_context_creates_child_logger(self) -> None:
        child = logger_module.JsonLogger().with_context("Child")
        with redirect_stdout(self._stdout):
            child.info("ping")
        record = json.loads(self._stdout.getvalue().strip())
        self.assertEqual(record["context"], "Child")

    def test_log_level_filter_hides_debug_when_info(self) -> None:
        os.environ["LOG_LEVEL"] = "info"
        logger_module._MIN_LEVEL = logger_module._LEVELS["info"]
        with redirect_stdout(self._stdout):
            log = logger_module.JsonLogger()
            log.set_context("Filter")
            log.debug("hidden")
            log.info("shown")
        lines = [line for line in self._stdout.getvalue().splitlines() if line]
        self.assertEqual(len(lines), 1)
        self.assertIn("shown", lines[0])

    def test_warn_alias(self) -> None:
        os.environ["LOG_LEVEL"] = "debug"
        logger_module._MIN_LEVEL = logger_module._LEVELS["debug"]
        with redirect_stderr(self._stderr):
            log = logger_module.JsonLogger()
            log.set_context("Alias")
            log.warn("watch out")
        record = json.loads(self._stderr.getvalue().strip())
        self.assertEqual(record["level"], "warning")


if __name__ == "__main__":
    unittest.main()
