from __future__ import annotations

from concurrent import futures

import grpc

from app.infrastructure.proto_loader import load_recommendation_proto
from app.services.interfaces import RecommendationStrategy

recommendation_pb2, recommendation_pb2_grpc = load_recommendation_proto()


class RecommendationGrpcService(recommendation_pb2_grpc.RecommendationServiceServicer):
    def __init__(self, strategy: RecommendationStrategy, history_repo, rating_repo, catalog_repo):
        self._strategy = strategy
        self._history_repo = history_repo
        self._rating_repo = rating_repo
        self._catalog_repo = catalog_repo

    def GetRecommendations(self, request, context):  # noqa: N802
        try:
            profile_id = request.profile_id
            limit = request.limit if request.limit > 0 else 10

            results = self._strategy.recommend(
                profile_id=profile_id,
                limit=limit,
                history_repo=self._history_repo,
                rating_repo=self._rating_repo,
                catalog_repo=self._catalog_repo,
            )

            items = []
            for r in results:
                items.append(
                    recommendation_pb2.RecommendationItem(
                        content_id=r["content_id"],
                        score=r["score"],
                        reason=r["reason"],
                        matching_genres=r["matching_genres"],
                    )
                )

            return recommendation_pb2.GetRecommendationsResponse(
                success=True,
                recommendations=items,
                error_message="",
            )
        except Exception as error:
            return recommendation_pb2.GetRecommendationsResponse(
                success=False,
                recommendations=[],
                error_message=str(error),
            )


def serve(
    host: str,
    port: int,
    strategy: RecommendationStrategy,
    history_repo,
    rating_repo,
    catalog_repo,
) -> None:
    server = grpc.server(futures.ThreadPoolExecutor(max_workers=10))
    recommendation_pb2_grpc.add_RecommendationServiceServicer_to_server(
        RecommendationGrpcService(strategy, history_repo, rating_repo, catalog_repo),
        server,
    )
    server.add_insecure_port(f"{host}:{port}")
    server.start()
    print(f"recommendation-service gRPC listening on {host}:{port}")
    server.wait_for_termination()
