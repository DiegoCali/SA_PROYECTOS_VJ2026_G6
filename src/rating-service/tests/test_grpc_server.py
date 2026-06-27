"""Tests for the gRPC server layer of rating-service.

We mock the proto-generated modules (rating_pb2, rating_pb2_grpc) and the
underlying RatingService to exercise the gRPC handlers' request/response
transformation and error mapping.
"""

import sys
import types
import unittest
from unittest.mock import MagicMock


def _build_request(
    profile_id="11111111-1111-1111-1111-111111111111",
    content_id="content-1",
    stars=None,
    recommended=None,
):
    req = MagicMock()
    req.profile_id = profile_id
    req.content_id = content_id
    if stars is not None:
        req.HasField = lambda name: name == "stars"
        req.stars = stars
    else:
        req.HasField = lambda name: name == "recommended"
    if recommended is not None:
        req.recommended = recommended
    return req


def _make_response_class(name):
    """Build a callable class that returns a MagicMock with the kwargs attached as attributes."""

    def factory(**kwargs):
        m = MagicMock(name=name)
        for k, v in kwargs.items():
            setattr(m, k, v)
        return m

    return factory


def _install_fake_proto_modules():
    """Create fake rating_pb2 and rating_pb2_grpc modules in sys.modules
    so that grpc.server.py can be imported without compiling the proto.
    """
    rating_pb2 = types.ModuleType("rating_pb2")
    rating_pb2.RatingResponse = _make_response_class("RatingResponse")
    rating_pb2.RatingRecord = _make_response_class("RatingRecord")
    rating_pb2.ListProfileRatingsResponse = _make_response_class(
        "ListProfileRatingsResponse"
    )
    rating_pb2.ContentSummaryResponse = _make_response_class("ContentSummaryResponse")
    rating_pb2.ContentSummariesResponse = _make_response_class(
        "ContentSummariesResponse"
    )
    rating_pb2.ContentRatingSummary = _make_response_class("ContentRatingSummary")
    rating_pb2.OperationResponse = _make_response_class("OperationResponse")

    rating_pb2_grpc = types.ModuleType("rating_pb2_grpc")
    rating_pb2_grpc.RatingServiceServicer = type("RatingServiceServicer", (), {})

    sys.modules["rating_pb2"] = rating_pb2
    sys.modules["rating_pb2_grpc"] = rating_pb2_grpc
    return rating_pb2


class RatingGrpcServiceTests(unittest.TestCase):
    def setUp(self):
        _install_fake_proto_modules()
        # Import after fakes installed.
        from app.grpc.server import RatingGrpcService

        self.RatingGrpcService = RatingGrpcService

        self.service = MagicMock()
        self.handler = RatingGrpcService(self.service)
        self.context = MagicMock()

    def test_upsert_rating_success(self):
        self.service.upsert_rating.return_value = {
            "id": "r1",
            "perfil_id": "p1",
            "contenido_id": "c1",
            "tipo_calificacion": "ESTRELLAS",
            "estrellas": 4,
            "recomendado": None,
            "create_at": None,
            "update_at": None,
        }
        req = _build_request(stars=4, recommended=None)

        response = self.handler.UpsertRating(req, self.context)

        self.assertTrue(response.success)
        self.assertEqual(response.error_message, "")

    def test_upsert_rating_value_error_returns_failure(self):
        self.service.upsert_rating.side_effect = ValueError("invalid")
        req = _build_request(stars=4, recommended=None)

        response = self.handler.UpsertRating(req, self.context)

        self.assertFalse(response.success)
        self.assertEqual(response.error_message, "invalid")

    def test_get_profile_rating_success_returns_record(self):
        self.service.get_profile_rating.return_value = {
            "id": "r1",
            "perfil_id": "p1",
            "contenido_id": "c1",
            "tipo_calificacion": "ESTRELLAS",
            "estrellas": 3,
            "recomendado": None,
            "create_at": None,
            "update_at": None,
        }
        req = _build_request()

        response = self.handler.GetProfileRating(req, self.context)

        self.assertTrue(response.success)
        self.assertEqual(response.error_message, "")

    def test_get_profile_rating_returns_empty_when_none(self):
        self.service.get_profile_rating.return_value = None
        req = _build_request()

        response = self.handler.GetProfileRating(req, self.context)

        self.assertTrue(response.success)
        self.assertEqual(response.error_message, "")

    def test_get_profile_rating_value_error(self):
        self.service.get_profile_rating.side_effect = ValueError("bad")
        req = _build_request()

        response = self.handler.GetProfileRating(req, self.context)

        self.assertFalse(response.success)
        self.assertEqual(response.error_message, "bad")

    def test_list_profile_ratings_success(self):
        self.service.list_profile_ratings.return_value = [
            {
                "id": "r1",
                "perfil_id": "p1",
                "contenido_id": "c1",
                "tipo_calificacion": "ESTRELLAS",
                "estrellas": 3,
                "recomendado": None,
                "create_at": None,
                "update_at": None,
            }
        ]
        req = _build_request()

        response = self.handler.ListProfileRatings(req, self.context)

        self.assertTrue(response.success)
        self.assertEqual(response.error_message, "")

    def test_list_profile_ratings_value_error(self):
        self.service.list_profile_ratings.side_effect = ValueError("bad")
        req = _build_request()

        response = self.handler.ListProfileRatings(req, self.context)

        self.assertFalse(response.success)
        self.assertEqual(response.error_message, "bad")

    def test_get_content_summary_success(self):
        self.service.get_content_summary.return_value = {
            "contenido_id": "c1",
            "total_calificaciones": 1,
            "total_calificaciones_estrellas": 4,
            "total_recomendaciones": 0,
            "total_recomendaciones_positivas": 0,
            "total_recomendaciones_negativas": 0,
            "promedio_estrellas": 4.0,
            "porcentaje_recomendacion": 0.0,
        }
        req = _build_request()

        response = self.handler.GetContentSummary(req, self.context)

        self.assertTrue(response.success)
        self.assertEqual(response.error_message, "")

    def test_get_content_summary_value_error(self):
        self.service.get_content_summary.side_effect = ValueError("bad")
        req = _build_request()

        response = self.handler.GetContentSummary(req, self.context)

        self.assertFalse(response.success)
        self.assertEqual(response.error_message, "bad")

    def test_get_content_summaries_success(self):
        self.service.get_content_summaries.return_value = [
            {
                "contenido_id": "c1",
                "total_calificaciones": 1,
                "total_calificaciones_estrellas": 4,
                "total_recomendaciones": 0,
                "total_recomendaciones_positivas": 0,
                "total_recomendaciones_negativas": 0,
                "promedio_estrellas": 4.0,
                "porcentaje_recomendacion": 0.0,
            }
        ]
        req = _build_request()

        response = self.handler.GetContentSummaries(req, self.context)

        self.assertTrue(response.success)
        self.assertEqual(response.error_message, "")

    def test_get_content_summaries_value_error(self):
        self.service.get_content_summaries.side_effect = ValueError("bad")
        req = _build_request()

        response = self.handler.GetContentSummaries(req, self.context)

        self.assertFalse(response.success)
        self.assertEqual(response.error_message, "bad")

    def test_delete_rating_success(self):
        self.service.delete_rating.return_value = None
        req = _build_request()

        response = self.handler.DeleteRating(req, self.context)

        self.assertTrue(response.success)
        self.assertEqual(response.error_message, "")
        self.service.delete_rating.assert_called_once()

    def test_delete_rating_value_error(self):
        self.service.delete_rating.side_effect = ValueError("bad")
        req = _build_request()

        response = self.handler.DeleteRating(req, self.context)

        self.assertFalse(response.success)
        self.assertEqual(response.error_message, "bad")


if __name__ == "__main__":
    unittest.main()
