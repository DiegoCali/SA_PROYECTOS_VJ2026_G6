"""Tests for the recommendation-service gRPC server.

We mock the proto-generated modules and the strategy to exercise the
server's request/response transformation and error handling.
"""

import sys
import types
import unittest
from unittest.mock import MagicMock


def _make_response_class(name):
    def factory(**kwargs):
        m = MagicMock(name=name)
        for k, v in kwargs.items():
            setattr(m, k, v)
        return m

    return factory


def _install_fake_proto_modules():
    recommendation_pb2 = types.ModuleType("recommendation_pb2")
    recommendation_pb2.RecommendationItem = _make_response_class("RecommendationItem")
    recommendation_pb2.GetRecommendationsResponse = _make_response_class(
        "GetRecommendationsResponse"
    )

    recommendation_pb2_grpc = types.ModuleType("recommendation_pb2_grpc")
    recommendation_pb2_grpc.RecommendationServiceServicer = type(
        "RecommendationServiceServicer", (), {}
    )

    sys.modules["recommendation_pb2"] = recommendation_pb2
    sys.modules["recommendation_pb2_grpc"] = recommendation_pb2_grpc
    return recommendation_pb2


def _build_request(profile_id="profile-1", limit=0):
    req = MagicMock()
    req.profile_id = profile_id
    req.limit = limit
    return req


class RecommendationGrpcServiceTests(unittest.TestCase):
    def setUp(self):
        _install_fake_proto_modules()
        from app.grpc.server import RecommendationGrpcService

        self.service = RecommendationGrpcService(
            strategy=MagicMock(),
            history_repo=MagicMock(),
            rating_repo=MagicMock(),
            catalog_repo=MagicMock(),
        )
        self.context = MagicMock()

    def test_get_recommendations_success(self):
        self.service._strategy.recommend.return_value = [
            {
                "content_id": "c1",
                "score": 0.9,
                "reason": "test",
                "matching_genres": ["acción"],
            }
        ]
        req = _build_request(profile_id="p1", limit=5)

        response = self.service.GetRecommendations(req, self.context)

        self.assertTrue(response.success)
        self.assertEqual(response.error_message, "")
        self.service._strategy.recommend.assert_called_once_with(
            profile_id="p1",
            limit=5,
            history_repo=self.service._history_repo,
            rating_repo=self.service._rating_repo,
            catalog_repo=self.service._catalog_repo,
        )

    def test_get_recommendations_uses_default_limit_when_zero(self):
        self.service._strategy.recommend.return_value = []
        req = _build_request(profile_id="p1", limit=0)

        self.service.GetRecommendations(req, self.context)

        called = self.service._strategy.recommend.call_args
        self.assertEqual(called.kwargs["limit"], 10)

    def test_get_recommendations_uses_default_limit_when_negative(self):
        self.service._strategy.recommend.return_value = []
        req = _build_request(profile_id="p1", limit=-3)

        self.service.GetRecommendations(req, self.context)

        called = self.service._strategy.recommend.call_args
        self.assertEqual(called.kwargs["limit"], 10)

    def test_get_recommendations_returns_error_on_exception(self):
        self.service._strategy.recommend.side_effect = RuntimeError("boom")
        req = _build_request(profile_id="p1", limit=5)

        response = self.service.GetRecommendations(req, self.context)

        self.assertFalse(response.success)
        self.assertEqual(response.error_message, "boom")
        self.assertEqual(response.recommendations, [])


class ServeTests(unittest.TestCase):
    def test_serve_starts_grpc_server_with_insecure_port(self):
        from unittest.mock import MagicMock, patch

        from app.grpc import server as server_mod

        fake_server = MagicMock()
        fake_server.add_insecure_port.return_value = 12345
        fake_server.start.return_value = None
        fake_server.wait_for_termination.return_value = None

        fake_executor = MagicMock()

        with (
            patch.object(server_mod, "grpc") as fake_grpc,
            patch.object(
                server_mod.futures, "ThreadPoolExecutor", return_value=fake_executor
            ),
        ):
            fake_grpc.server.return_value = fake_server

            server_mod.serve(
                host="127.0.0.1",
                port=50051,
                strategy=MagicMock(),
                history_repo=MagicMock(),
                rating_repo=MagicMock(),
                catalog_repo=MagicMock(),
            )

        fake_grpc.server.assert_called_once()
        fake_server.add_insecure_port.assert_called_once_with("127.0.0.1:50051")
        fake_server.start.assert_called_once_with()
        fake_server.wait_for_termination.assert_called_once_with()


if __name__ == "__main__":
    unittest.main()
