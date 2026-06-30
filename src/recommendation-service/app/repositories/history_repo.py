from __future__ import annotations

from app.services.interfaces import HistoryRepository
from app.grpc.clients.history_client import HistoryClient


class GrpcHistoryRepository(HistoryRepository):
    def __init__(self, client: HistoryClient):
        self._client = client

    def get_recent_history(self, profile_id: str, limit: int) -> list[dict]:
        return self._client.list_recent_history(profile_id, limit)
