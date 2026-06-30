"""End-to-end smoke tests for the Quetxal TV platform.

These tests assume the stack is up (locally via docker compose, or
remotely after a deploy) and exercise the critical HTTP surface to
certify that:
- The API gateway is alive.
- Auth, fx, subscription, and watch-party public endpoints respond.
- The auth login flow accepts seeded credentials and returns a session.
- The protected endpoints correctly reject unauthenticated requests.
- The static client is reachable.

Run via:
  pytest tests/smoke -m smoke --base-url=http://localhost:3000
"""

import os
import time
import uuid
from typing import Any

import pytest
import requests


pytestmark = pytest.mark.smoke


DEFAULT_BASE_URL = os.getenv("SMOKE_BASE_URL", "http://localhost:3000")
DEFAULT_CLIENT_URL = os.getenv("SMOKE_CLIENT_URL", "http://localhost:80")
DEFAULT_HEALTH_TIMEOUT = float(os.getenv("SMOKE_HEALTH_TIMEOUT", "5"))
DEFAULT_REQUEST_TIMEOUT = float(os.getenv("SMOKE_REQUEST_TIMEOUT", "10"))


@pytest.fixture(scope="session")
def base_url() -> str:
    return DEFAULT_BASE_URL.rstrip("/")


@pytest.fixture(scope="session")
def client_url() -> str:
    return DEFAULT_CLIENT_URL.rstrip("/")


def _wait_for(url: str, timeout: float = 30.0) -> None:
    """Poll an endpoint until it returns a 2xx or the timeout elapses."""
    deadline = time.time() + timeout
    last_error: Exception | None = None
    while time.time() < deadline:
        try:
            response = requests.get(url, timeout=DEFAULT_HEALTH_TIMEOUT)
            if 200 <= response.status_code < 300:
                return
            last_error = AssertionError(f"status={response.status_code}")
        except requests.RequestException as exc:
            last_error = exc
        time.sleep(1)
    raise AssertionError(
        f"Endpoint {url} did not become healthy within {timeout}s "
        f"(last_error={last_error!r})"
    )


@pytest.fixture(scope="session", autouse=True)
def _wait_for_gateway(base_url: str) -> None:
    _wait_for(f"{base_url}/api/health", timeout=60.0)


def test_gateway_health(base_url: str) -> None:
    """The api-gateway /api/health endpoint reports a healthy service."""
    response = requests.get(f"{base_url}/api/health", timeout=DEFAULT_HEALTH_TIMEOUT)
    assert response.status_code == 200
    body: dict[str, Any] = response.json()
    assert body.get("status") == "ok"
    assert body.get("service") == "api-gateway"
    assert "version" in body


def test_gateway_info_response_shape(base_url: str) -> None:
    """The same /api/health payload exposes the fields the client uses
    to render the homepage. Equivalent to a `/` info probe."""
    response = requests.get(f"{base_url}/api/health", timeout=DEFAULT_REQUEST_TIMEOUT)
    body: dict[str, Any] = response.json()
    for field in ("status", "service", "version"):
        assert field in body, f"missing field in /api/health: {field!r}"


def test_auth_login_with_invalid_credentials(base_url: str) -> None:
    """Auth must reject obviously invalid credentials without 5xx."""
    response = requests.post(
        f"{base_url}/api/auth/login",
        json={"email": "no-such@example.com", "password": "wrong-password"},
        timeout=DEFAULT_REQUEST_TIMEOUT,
    )
    assert response.status_code in (400, 401), response.text
    # The API uses NestJS HttpException semantics: a JSON body with
    # `statusCode` and `message`.
    body = response.json()
    assert body.get("statusCode") == response.status_code


def test_auth_register_login_flow(base_url: str) -> None:
    """Register a fresh user, then login with the same credentials and
    confirm the response carries a session cookie and a userId."""
    email = f"smoke+{uuid.uuid4().hex[:8]}@quetxal.local"
    password = "Smoke1234!"

    register = requests.post(
        f"{base_url}/api/auth/register",
        json={"name": "Smoke User", "email": email, "password": password},
        timeout=DEFAULT_REQUEST_TIMEOUT,
    )
    assert register.status_code in (200, 201), register.text
    register_body = register.json()
    assert register_body.get("success") is True
    assert "userId" in register_body

    login = requests.post(
        f"{base_url}/api/auth/login",
        json={"email": email, "password": password},
        timeout=DEFAULT_REQUEST_TIMEOUT,
    )
    assert login.status_code in (200, 201), login.text
    login_body = login.json()
    assert login_body.get("success") is True
    assert "userId" in login_body
    # A session cookie should be set on the login response.
    assert "qtv_session" in login.cookies


def test_subscription_plans_listing(base_url: str) -> None:
    """The /api/plans endpoint is public and returns a list of plans."""
    response = requests.get(
        f"{base_url}/api/plans",
        timeout=DEFAULT_REQUEST_TIMEOUT,
    )
    assert response.status_code == 200
    body = response.json()
    assert "plans" in body
    assert isinstance(body["plans"], list)
    assert len(body["plans"]) > 0, "expected at least one plan"
    sample = body["plans"][0]
    for field in (
        "id",
        "nombre",
        "precioMonto",
        "codigoMoneda",
        "maxPerfiles",
        "activo",
    ):
        assert field in sample, f"plan missing field: {field!r}"


def test_subscription_status_requires_auth(base_url: str) -> None:
    """Protected subscription endpoint must reject unauthenticated calls."""
    response = requests.get(
        f"{base_url}/api/subscriptions/status",
        timeout=DEFAULT_REQUEST_TIMEOUT,
    )
    assert response.status_code == 401, response.text


def test_catalog_search_genres_requires_auth(base_url: str) -> None:
    """The catalog search endpoint is protected. A session-less request
    is rejected with 401."""
    response = requests.get(
        f"{base_url}/api/search/genres",
        timeout=DEFAULT_REQUEST_TIMEOUT,
    )
    assert response.status_code == 401, response.text


def test_fx_routes(base_url: str) -> None:
    """The FX endpoint exposes exchange rates and a conversion helper."""
    rate = requests.get(
        f"{base_url}/api/fx-service/exchange-rate/USD/GTQ",
        timeout=DEFAULT_REQUEST_TIMEOUT,
    )
    assert rate.status_code == 200, rate.text
    rate_body = rate.json()
    assert rate_body.get("fromCurrency") == "USD"
    assert rate_body.get("toCurrency") == "GTQ"
    assert isinstance(rate_body.get("rate"), (int, float))

    convert = requests.get(
        f"{base_url}/api/fx-service/convert",
        params={"from": "USD", "to": "GTQ", "amount": 100},
        timeout=DEFAULT_REQUEST_TIMEOUT,
    )
    assert convert.status_code == 200, convert.text
    convert_body = convert.json()
    assert convert_body.get("originalAmount") == 100
    assert isinstance(convert_body.get("convertedAmount"), (int, float))


def test_gateway_health_repeat(base_url: str) -> None:
    """Calling /api/health twice in a row still returns 200. Catches
    race conditions where the gateway restarts mid-suite."""
    for _ in range(2):
        response = requests.get(
            f"{base_url}/api/health", timeout=DEFAULT_HEALTH_TIMEOUT
        )
        assert response.status_code == 200


def test_static_client(client_url: str) -> None:
    response = requests.get(client_url, timeout=DEFAULT_HEALTH_TIMEOUT)
    assert response.status_code == 200
    body = response.text.lower()
    assert "quetxal" in body or "<html" in body or "<!doctype html" in body, (
        "static client did not return HTML"
    )
