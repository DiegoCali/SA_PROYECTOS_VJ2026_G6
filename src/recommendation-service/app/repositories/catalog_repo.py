from __future__ import annotations

from app.services.interfaces import CatalogRepository
from app.grpc.clients.catalog_client import CatalogClient


class GrpcCatalogRepository(CatalogRepository):
    def __init__(self, client: CatalogClient):
        self._client = client

    def get_content_detail(self, content_id: str) -> dict | None:
        return self._client.get_content_detail(content_id)

    def search_content_by_genre(self, genero: str, tipo: str | None, limit: int) -> list[dict]:
        return self._client.search_content_by_genre(genero, tipo, limit)
