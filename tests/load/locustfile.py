"""Locust load test for the Quetxal TV API.

Simulates concurrent users browsing the catalog, looking up FX rates,
fetching subscription plans, registering + logging in, and rating
content. The default profile is intentionally conservative (100 users,
3 minutes) so that the test fits inside a CI window without saturating
shared infrastructure.

Run via:
  tests/load/run.sh https://quetxal.example.com
or directly:
  locust -f locustfile.py --host=https://quetxal.example.com
"""

from __future__ import annotations

import os
import random
import uuid
from typing import Any

from locust import HttpUser, between, events, task


DEFAULT_CATALOG_IDS = (
    "demo-movie-1",
    "demo-movie-2",
    "demo-series-1",
)


def _resolve_smoke_user() -> tuple[str, str]:
    email = os.getenv("LOAD_TEST_EMAIL")
    password = os.getenv("LOAD_TEST_PASSWORD")
    if email and password:
        return email, password
    suffix = uuid.uuid4().hex[:8]
    return f"loadtest+{suffix}@quetxal.local", "LoadTest1234!"


class QuetxalUser(HttpUser):
    """Simulates a typical Quetxal TV viewer."""

    wait_time = between(1, 3)

    def on_start(self) -> None:
        self.email, self.password = _resolve_smoke_user()
        self._register()
        self.access_token: str | None = None
        self.active_profile_id: str | None = None
        self._login()
        if self.access_token:
            self._select_first_profile()

    # ── low-volume critical paths ────────────────────────────────────────────

    @task(5)
    def browse_catalog(self) -> None:
        self.client.get(
            "/api/search/content",
            params={"q": "", "tipo": "pelicula", "genero": ""},
            name="GET /api/search/content",
        )

    @task(3)
    def view_genres(self) -> None:
        self.client.get("/api/search/genres", name="GET /api/search/genres")

    @task(2)
    def get_fx_rate(self) -> None:
        self.client.get(
            "/api/fx-service/exchange-rate/USD/GTQ",
            name="GET /api/fx-service/exchange-rate",
        )

    @task(2)
    def convert_fx(self) -> None:
        self.client.get(
            "/api/fx-service/convert",
            params={"from": "USD", "to": "GTQ", "amount": random.randint(10, 5000)},
            name="GET /api/fx-service/convert",
        )

    @task(2)
    def list_plans(self) -> None:
        self.client.get(
            "/api/plans",
            params={"currency": "GTQ"},
            name="GET /api/plans",
        )

    @task(1)
    def rate_content(self) -> None:
        if not (self.access_token and self.active_profile_id):
            return
        content_id = random.choice(DEFAULT_CATALOG_IDS)
        self.client.post(
            f"/api/ratings/{content_id}",
            headers={"Authorization": f"Bearer {self.access_token}"},
            json={"stars": random.randint(3, 5), "recommended": True},
            name="POST /api/ratings/{id}",
        )

    @task(1)
    def list_recent_history(self) -> None:
        if not (self.access_token and self.active_profile_id):
            return
        self.client.get(
            "/api/history/recent",
            params={"limit": 5},
            headers={"Authorization": f"Bearer {self.access_token}"},
            name="GET /api/history/recent",
        )

    # ── internal helpers ────────────────────────────────────────────────────

    def _register(self) -> None:
        try:
            self.client.post(
                "/api/auth/register",
                json={
                    "name": "Load Test",
                    "email": self.email,
                    "password": self.password,
                },
                name="POST /api/auth/register",
            )
        except Exception:  # noqa: BLE001 — locust tolerates bootstrap failures
            pass

    def _login(self) -> None:
        try:
            response = self.client.post(
                "/api/auth/login",
                json={"email": self.email, "password": self.password},
                name="POST /api/auth/login",
            )
        except Exception:  # noqa: BLE001
            return
        if response.status_code >= 300:
            return
        try:
            data: dict[str, Any] = response.json()
        except ValueError:
            return
        self.access_token = data.get("accessToken") or data.get("access_token")
        if not self.access_token and "qtv_session" in response.cookies:
            self.access_token = response.cookies.get("qtv_session")

    def _select_first_profile(self) -> None:
        if not self.access_token:
            return
        headers = {"Authorization": f"Bearer {self.access_token}"}
        try:
            profiles = self.client.get(
                "/api/profiles", headers=headers, name="GET /api/profiles"
            )
        except Exception:  # noqa: BLE001
            return
        if profiles.status_code >= 300:
            return
        try:
            body: dict[str, Any] = profiles.json()
        except ValueError:
            return
        items = body.get("profiles") or []
        if not items:
            return
        profile = items[0]
        self.active_profile_id = profile.get("id")
        try:
            self.client.post(
                f"/api/profiles/{self.active_profile_id}/select",
                headers=headers,
                name="POST /api/profiles/{id}/select",
            )
        except Exception:  # noqa: BLE001
            return


@events.test_start.add_listener
def _on_test_start(environment, **_kwargs) -> None:  # noqa: ANN001
    print(f"[locust] starting against host={environment.host}")  # noqa: T201


@events.test_stop.add_listener
def _on_test_stop(environment, **_kwargs) -> None:  # noqa: ANN001
    stats = environment.stats
    print(  # noqa: T201
        f"[locust] finished: total={stats.total.num_requests} "
        f"failures={stats.total.num_failures} "
        f"p95={stats.total.get_response_time_percentile(0.95):.0f}ms"
    )
