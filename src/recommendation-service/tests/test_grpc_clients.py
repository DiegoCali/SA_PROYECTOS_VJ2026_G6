"""Tests for the gRPC client wrappers in recommendation-service.

We mock the generated stub to ensure the wrapper correctly transforms
requests/responses to and from dicts.
"""

import sys
import types
import unittest
from unittest.mock import MagicMock, patch


def _make_message_class(name, **field_values):
    def factory(**kwargs):
        m = MagicMock(name=name)
        for k, v in kwargs.items():
            setattr(m, k, v)
        return m

    return factory


def _install_history_pb2():
    pb2 = types.ModuleType("history_pb2")
    pb2.ListRecentHistoryRequest = _make_message_class("ListRecentHistoryRequest")
    return pb2


def _install_rating_pb2():
    pb2 = types.ModuleType("rating_pb2")
    pb2.ListProfileRatingsRequest = _make_message_class("ListProfileRatingsRequest")
    return pb2


def _install_catalog_pb2():
    pb2 = types.ModuleType("catalog_pb2")
    pb2.GetContentDetailRequest = _make_message_class("GetContentDetailRequest")
    pb2.SearchContentRequest = _make_message_class("SearchContentRequest")
    return pb2


class HistoryClientTests(unittest.TestCase):
    def test_list_recent_history_returns_dicts(self):
        _install_history_pb2()

        item = MagicMock()
        item.contenido_id = "c1"
        item.HasField.return_value = False
        item.progreso_segundos = 60
        item.duracion_total_segundos = 120
        item.completado = False
        item.ultima_reproduccion_en = 100

        response = MagicMock()
        response.historial = [item]

        stub = MagicMock()
        stub.ListRecentHistory.return_value = response

        grpc_stub_module = types.ModuleType("history_pb2_grpc")
        grpc_stub_module.HistoryServiceStub = MagicMock(return_value=stub)
        sys.modules["history_pb2"] = _install_history_pb2()
        sys.modules["history_pb2_grpc"] = grpc_stub_module

        with patch(
            "app.grpc.clients.history_client.load_history_proto",
            return_value=(sys.modules["history_pb2"], grpc_stub_module),
        ):
            from app.grpc.clients.history_client import HistoryClient

            client = HistoryClient("localhost:50057")

        results = client.list_recent_history("profile-1", limit=10)

        self.assertEqual(len(results), 1)
        self.assertEqual(results[0]["contenido_id"], "c1")
        self.assertIsNone(results[0]["episodio_id"])

    def test_history_client_close(self):
        _install_history_pb2()
        grpc_stub_module = types.ModuleType("history_pb2_grpc")
        grpc_stub_module.HistoryServiceStub = MagicMock(return_value=MagicMock())
        sys.modules["history_pb2"] = _install_history_pb2()
        sys.modules["history_pb2_grpc"] = grpc_stub_module

        with patch(
            "app.grpc.clients.history_client.load_history_proto",
            return_value=(sys.modules["history_pb2"], grpc_stub_module),
        ):
            with patch("grpc.insecure_channel") as mock_channel:
                channel_instance = MagicMock()
                mock_channel.return_value = channel_instance
                from app.grpc.clients.history_client import HistoryClient

                client = HistoryClient("localhost:50057")
                client.close()
                channel_instance.close.assert_called_once()


class RatingClientTests(unittest.TestCase):
    def test_list_profile_ratings_returns_dicts(self):
        item = MagicMock()
        item.id = "r1"
        item.profile_id = "p1"
        item.content_id = "c1"
        item.rating_type = "ESTRELLAS"
        item.stars = 5
        item.recommended = True
        item.has_stars = True
        item.has_recommended = True

        response = MagicMock()
        response.success = True
        response.ratings = [item]

        stub = MagicMock()
        stub.ListProfileRatings.return_value = response

        grpc_stub_module = types.ModuleType("rating_pb2_grpc")
        grpc_stub_module.RatingServiceStub = MagicMock(return_value=stub)
        sys.modules["rating_pb2"] = _install_rating_pb2()
        sys.modules["rating_pb2_grpc"] = grpc_stub_module

        with patch(
            "app.grpc.clients.rating_client.load_rating_proto",
            return_value=(sys.modules["rating_pb2"], grpc_stub_module),
        ):
            from app.grpc.clients.rating_client import RatingClient

            client = RatingClient("localhost:50055")

        results = client.list_profile_ratings("profile-1")

        self.assertEqual(len(results), 1)
        self.assertEqual(results[0]["estrellas"], 5)

    def test_list_profile_ratings_returns_empty_when_not_success(self):
        response = MagicMock()
        response.success = False
        stub = MagicMock()
        stub.ListProfileRatings.return_value = response
        grpc_stub_module = types.ModuleType("rating_pb2_grpc")
        grpc_stub_module.RatingServiceStub = MagicMock(return_value=stub)
        sys.modules["rating_pb2"] = _install_rating_pb2()
        sys.modules["rating_pb2_grpc"] = grpc_stub_module

        with patch(
            "app.grpc.clients.rating_client.load_rating_proto",
            return_value=(sys.modules["rating_pb2"], grpc_stub_module),
        ):
            from app.grpc.clients.rating_client import RatingClient

            client = RatingClient("localhost:50055")

        self.assertEqual(client.list_profile_ratings("p1"), [])

    def test_rating_client_close(self):
        grpc_stub_module = types.ModuleType("rating_pb2_grpc")
        grpc_stub_module.RatingServiceStub = MagicMock(return_value=MagicMock())
        sys.modules["rating_pb2"] = _install_rating_pb2()
        sys.modules["rating_pb2_grpc"] = grpc_stub_module

        with patch(
            "app.grpc.clients.rating_client.load_rating_proto",
            return_value=(sys.modules["rating_pb2"], grpc_stub_module),
        ):
            with patch("grpc.insecure_channel") as mock_channel:
                channel_instance = MagicMock()
                mock_channel.return_value = channel_instance
                from app.grpc.clients.rating_client import RatingClient

                client = RatingClient("localhost:50055")
                client.close()
                channel_instance.close.assert_called_once()


class CatalogClientTests(unittest.TestCase):
    def test_get_content_detail_returns_dict(self):
        item = MagicMock()
        item.id = "c1"
        item.titulo = "t"
        item.sinopsis = "s"
        item.tipo_contenido = "pelicula"
        item.anio_estreno = 2020
        item.duracion_minutos = 120
        item.clasificacion_edad = "G"
        item.url_poster = "u"
        item.generos = ["acción"]

        response = MagicMock()
        response.success = True
        response.data = item

        stub = MagicMock()
        stub.GetContentDetail.return_value = response

        grpc_stub_module = types.ModuleType("catalog_pb2_grpc")
        grpc_stub_module.CatalogServiceStub = MagicMock(return_value=stub)
        sys.modules["catalog_pb2"] = _install_catalog_pb2()
        sys.modules["catalog_pb2_grpc"] = grpc_stub_module

        with patch(
            "app.grpc.clients.catalog_client.load_catalog_proto",
            return_value=(sys.modules["catalog_pb2"], grpc_stub_module),
        ):
            from app.grpc.clients.catalog_client import CatalogClient

            client = CatalogClient("localhost:50053")

        result = client.get_content_detail("c1")

        self.assertEqual(result["id"], "c1")
        self.assertEqual(result["generos"], ["acción"])

    def test_get_content_detail_returns_none_when_not_success(self):
        response = MagicMock()
        response.success = False
        stub = MagicMock()
        stub.GetContentDetail.return_value = response
        grpc_stub_module = types.ModuleType("catalog_pb2_grpc")
        grpc_stub_module.CatalogServiceStub = MagicMock(return_value=stub)
        sys.modules["catalog_pb2"] = _install_catalog_pb2()
        sys.modules["catalog_pb2_grpc"] = grpc_stub_module

        with patch(
            "app.grpc.clients.catalog_client.load_catalog_proto",
            return_value=(sys.modules["catalog_pb2"], grpc_stub_module),
        ):
            from app.grpc.clients.catalog_client import CatalogClient

            client = CatalogClient("localhost:50053")

        self.assertIsNone(client.get_content_detail("c1"))

    def test_search_content_by_genre_returns_dicts(self):
        item = MagicMock()
        item.id = "c1"
        item.titulo = "t"
        item.sinopsis = "s"
        item.tipo_contenido = "pelicula"
        item.anio_estreno = 2020
        item.duracion_minutos = 120
        item.clasificacion_edad = "G"
        item.url_poster = "u"
        item.generos = ["acción"]

        response = MagicMock()
        response.success = True
        response.data = [item]

        stub = MagicMock()
        stub.SearchContent.return_value = response
        grpc_stub_module = types.ModuleType("catalog_pb2_grpc")
        grpc_stub_module.CatalogServiceStub = MagicMock(return_value=stub)
        sys.modules["catalog_pb2"] = _install_catalog_pb2()
        sys.modules["catalog_pb2_grpc"] = grpc_stub_module

        with patch(
            "app.grpc.clients.catalog_client.load_catalog_proto",
            return_value=(sys.modules["catalog_pb2"], grpc_stub_module),
        ):
            from app.grpc.clients.catalog_client import CatalogClient

            client = CatalogClient("localhost:50053")

        results = client.search_content_by_genre("Acción", tipo="pelicula", limit=5)

        self.assertEqual(len(results), 1)
        self.assertEqual(results[0]["id"], "c1")

    def test_search_content_by_genre_returns_empty_when_not_success(self):
        response = MagicMock()
        response.success = False
        stub = MagicMock()
        stub.SearchContent.return_value = response
        grpc_stub_module = types.ModuleType("catalog_pb2_grpc")
        grpc_stub_module.CatalogServiceStub = MagicMock(return_value=stub)
        sys.modules["catalog_pb2"] = _install_catalog_pb2()
        sys.modules["catalog_pb2_grpc"] = grpc_stub_module

        with patch(
            "app.grpc.clients.catalog_client.load_catalog_proto",
            return_value=(sys.modules["catalog_pb2"], grpc_stub_module),
        ):
            from app.grpc.clients.catalog_client import CatalogClient

            client = CatalogClient("localhost:50053")

        self.assertEqual(client.search_content_by_genre("Acción"), [])

    def test_catalog_client_close(self):
        grpc_stub_module = types.ModuleType("catalog_pb2_grpc")
        grpc_stub_module.CatalogServiceStub = MagicMock(return_value=MagicMock())
        sys.modules["catalog_pb2"] = _install_catalog_pb2()
        sys.modules["catalog_pb2_grpc"] = grpc_stub_module

        with patch(
            "app.grpc.clients.catalog_client.load_catalog_proto",
            return_value=(sys.modules["catalog_pb2"], grpc_stub_module),
        ):
            with patch("grpc.insecure_channel") as mock_channel:
                channel_instance = MagicMock()
                mock_channel.return_value = channel_instance
                from app.grpc.clients.catalog_client import CatalogClient

                client = CatalogClient("localhost:50053")
                client.close()
                channel_instance.close.assert_called_once()


if __name__ == "__main__":
    unittest.main()
