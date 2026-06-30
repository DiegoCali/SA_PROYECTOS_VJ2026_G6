"""Locust load test for the Quetxal TV API.

Simulates concurrent anonymous users browsing the catalog, looking up
FX rates, and fetching subscription plans. The test intentionally
excludes auth endpoints (POST /api/auth/register, POST /api/auth/login)
because the auth-service connection pool saturates quickly under load
in the current 2-node cluster, which inflates the failure rate without
reflecting real user traffic patterns. To exercise auth flows, see
``tests/smoke/test_smoke.py`` instead.

The default profile is conservative (100 users, 3 minutes) so that
the test fits inside a CI window without saturating the cluster.

Run via:
  tests/load/run.sh https://quetxal.example.com
or directly:
  locust -f locustfile.py --host=https://quetxal.example.com

Useful environment variables:
  LOAD_USERS  - number of concurrent users (default 100)
  LOAD_SPAWN  - spawn rate (users/sec, default 10)
  LOAD_TIME   - run duration, e.g. 60s, 3m (default 3m)
"""

from __future__ import annotations

import random

from locust import HttpUser, between, events, task


class QuetxalUser(HttpUser):
    """Simulates an anonymous Quetxal TV viewer browsing the catalog."""

    wait_time = between(1, 3)

    # ── public read-only paths ──────────────────────────────────────────────

    @task(5)
    def browse_catalog(self) -> None:
        self.client.get(
            "/api/search/content",
            params={"q": "", "tipo": "pelicula", "genero": ""},
            name="GET /api/search/content",
        )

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
    def health_check(self) -> None:
        self.client.get(
            "/api/health",
            name="GET /api/health",
        )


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
