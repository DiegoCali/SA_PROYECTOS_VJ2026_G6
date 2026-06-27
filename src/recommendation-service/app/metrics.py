"""Prometheus metrics for rating-service.

Exposes a `GET /metrics` endpoint that returns the standard process
metrics collected by prometheus_client. Service-specific counters and
histograms should register themselves on the same `REGISTRY` so a
single scrape covers everything.
"""

from __future__ import annotations

from prometheus_client import (
    CONTENT_TYPE_LATEST,
    CollectorRegistry,
    generate_latest,
    process_collector,
)
from prometheus_client.registry import REGISTRY


def metrics_response() -> tuple[bytes, int]:
    """Build a (body, status_code) tuple ready to be returned from
    a Flask/Quart/whatever-HTTP-handler-you-use view."""
    try:
        registry = REGISTRY
        # Ensure default process collectors are registered (only on the
        # first call, since `REGISTRY` already contains them in practice).
        for collector in list(registry._collector_to_names.keys()):  # type: ignore[attr-defined]
            if isinstance(collector, process_collector.ProcessCollector):
                break
        else:
            registry.register(process_collector.ProcessCollector())
    except (ValueError, KeyError):
        # Collector already registered - that's fine.
        pass

    body = generate_latest(REGISTRY)
    return body, 200


def content_type() -> str:
    return CONTENT_TYPE_LATEST
