from __future__ import annotations

from concurrent import futures

import grpc

from app.infrastructure.proto_loader import load_rating_proto
from app.services.rating_service import RatingService, to_unix_millis


rating_pb2, rating_pb2_grpc = load_rating_proto()


class RatingGrpcService(rating_pb2_grpc.RatingServiceServicer):
    def __init__(self, service: RatingService):
        self._service = service

    def UpsertRating(self, request, context):  # noqa: N802 - gRPC contract
        try:
            rating = self._service.upsert_rating(
                request.profile_id,
                request.content_id,
                request.stars if request.HasField("stars") else None,
                request.recommended if request.HasField("recommended") else None,
            )
            return rating_pb2.RatingResponse(
                success=True,
                rating=self._build_rating_record(rating),
                error_message="",
            )
        except ValueError as error:
            return rating_pb2.RatingResponse(success=False, error_message=str(error))

    def GetProfileRating(self, request, context):  # noqa: N802
        try:
            rating = self._service.get_profile_rating(
                request.profile_id, request.content_id
            )
            if rating is None:
                return rating_pb2.RatingResponse(success=True, error_message="")
            return rating_pb2.RatingResponse(
                success=True,
                rating=self._build_rating_record(rating),
                error_message="",
            )
        except ValueError as error:
            return rating_pb2.RatingResponse(success=False, error_message=str(error))

    def ListProfileRatings(self, request, context):  # noqa: N802
        try:
            ratings = self._service.list_profile_ratings(request.profile_id)
            return rating_pb2.ListProfileRatingsResponse(
                success=True,
                ratings=[self._build_rating_record(r) for r in ratings],
                error_message="",
            )
        except ValueError as error:
            return rating_pb2.ListProfileRatingsResponse(
                success=False, error_message=str(error)
            )

    def GetContentSummary(self, request, context):  # noqa: N802
        try:
            summary = self._service.get_content_summary(request.content_id)
            return rating_pb2.ContentSummaryResponse(
                success=True,
                summary=self._build_summary(summary),
                error_message="",
            )
        except ValueError as error:
            return rating_pb2.ContentSummaryResponse(
                success=False, error_message=str(error)
            )

    def GetContentSummaries(self, request, context):  # noqa: N802
        try:
            summaries = self._service.get_content_summaries(list(request.content_ids))
            return rating_pb2.ContentSummariesResponse(
                success=True,
                summaries=[self._build_summary(summary) for summary in summaries],
                error_message="",
            )
        except ValueError as error:
            return rating_pb2.ContentSummariesResponse(
                success=False, error_message=str(error)
            )

    def DeleteRating(self, request, context):  # noqa: N802
        try:
            self._service.delete_rating(request.profile_id, request.content_id)
            return rating_pb2.OperationResponse(success=True, error_message="")
        except ValueError as error:
            return rating_pb2.OperationResponse(success=False, error_message=str(error))

    def _build_rating_record(self, rating: dict):
        return rating_pb2.RatingRecord(
            id=str(rating["id"]),
            profile_id=str(rating["perfil_id"]),
            content_id=rating["contenido_id"],
            rating_type=rating["tipo_calificacion"],
            stars=rating["estrellas"] or 0,
            recommended=bool(rating["recomendado"])
            if rating["recomendado"] is not None
            else False,
            has_stars=rating["estrellas"] is not None,
            has_recommended=rating["recomendado"] is not None,
            created_at=to_unix_millis(rating["create_at"]),
            updated_at=to_unix_millis(rating["update_at"]),
        )

    def _build_summary(self, summary: dict):
        return rating_pb2.ContentRatingSummary(
            content_id=summary["contenido_id"],
            average_stars=float(summary["promedio_estrellas"] or 0),
            ratings_count=int(summary["total_calificaciones"] or 0),
            recommendations_count=int(summary["total_recomendaciones"] or 0),
            thumbs_up_count=int(summary["total_recomendaciones_positivas"] or 0),
            thumbs_down_count=int(summary["total_recomendaciones_negativas"] or 0),
            recommendation_percentage=float(summary["porcentaje_recomendacion"] or 0),
        )


def serve(host: str, port: int, service: RatingService) -> None:
    server = grpc.server(futures.ThreadPoolExecutor(max_workers=10))
    rating_pb2_grpc.add_RatingServiceServicer_to_server(
        RatingGrpcService(service), server
    )
    server.add_insecure_port(f"{host}:{port}")
    server.start()
    from app.common.logger import logger

    logger.info("rating-service gRPC listening", {"host": host, "port": port})
    server.wait_for_termination()
