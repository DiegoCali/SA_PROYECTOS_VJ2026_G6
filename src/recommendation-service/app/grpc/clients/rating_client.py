from __future__ import annotations

import grpc

from app.infrastructure.proto_loader import load_rating_proto


class RatingClient:
    def __init__(self, address: str):
        self._channel = grpc.insecure_channel(address)
        rating_pb2, rating_pb2_grpc = load_rating_proto()
        self._rating_pb2 = rating_pb2
        self._stub = rating_pb2_grpc.RatingServiceStub(self._channel)

    def list_profile_ratings(self, profile_id: str) -> list[dict]:
        request = self._rating_pb2.ListProfileRatingsRequest(profile_id=profile_id)
        response = self._stub.ListProfileRatings(request)
        if not response.success:
            return []
        results = []
        for r in response.ratings:
            results.append({
                "id": r.id,
                "perfil_id": r.profile_id,
                "contenido_id": r.content_id,
                "tipo_calificacion": r.rating_type,
                "estrellas": r.stars,
                "recomendado": r.recommended,
                "has_stars": r.has_stars,
                "has_recommended": r.has_recommended,
            })
        return results

    def close(self):
        self._channel.close()
