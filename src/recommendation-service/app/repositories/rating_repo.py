from __future__ import annotations

from app.services.interfaces import RatingRepository
from app.grpc.clients.rating_client import RatingClient


class GrpcRatingRepository(RatingRepository):
    def __init__(self, client: RatingClient):
        self._client = client

    def get_profile_ratings(self, profile_id: str) -> list[dict]:
        return self._client.list_profile_ratings(profile_id)
