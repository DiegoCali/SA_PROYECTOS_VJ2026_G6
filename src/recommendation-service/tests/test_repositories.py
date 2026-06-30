"""Tests for recommendation-service repositories (delegation)."""

import unittest
from unittest.mock import MagicMock


class GrpcHistoryRepositoryTests(unittest.TestCase):
    def test_get_recent_history_delegates_to_client(self):
        from app.repositories.history_repo import GrpcHistoryRepository

        client = MagicMock()
        client.list_recent_history.return_value = [{"contenido_id": "c1"}]
        repo = GrpcHistoryRepository(client)

        result = repo.get_recent_history("p1", limit=10)

        client.list_recent_history.assert_called_once_with("p1", 10)
        self.assertEqual(result, [{"contenido_id": "c1"}])


class GrpcRatingRepositoryTests(unittest.TestCase):
    def test_get_profile_ratings_delegates_to_client(self):
        from app.repositories.rating_repo import GrpcRatingRepository

        client = MagicMock()
        client.list_profile_ratings.return_value = [{"contenido_id": "c1"}]
        repo = GrpcRatingRepository(client)

        result = repo.get_profile_ratings("p1")

        client.list_profile_ratings.assert_called_once_with("p1")
        self.assertEqual(result, [{"contenido_id": "c1"}])


class GrpcCatalogRepositoryTests(unittest.TestCase):
    def test_get_content_detail_delegates(self):
        from app.repositories.catalog_repo import GrpcCatalogRepository

        client = MagicMock()
        client.get_content_detail.return_value = {"id": "c1"}
        repo = GrpcCatalogRepository(client)

        result = repo.get_content_detail("c1")

        client.get_content_detail.assert_called_once_with("c1")
        self.assertEqual(result, {"id": "c1"})

    def test_search_content_by_genre_delegates(self):
        from app.repositories.catalog_repo import GrpcCatalogRepository

        client = MagicMock()
        client.search_content_by_genre.return_value = [{"id": "c1"}]
        repo = GrpcCatalogRepository(client)

        result = repo.search_content_by_genre("Acción", tipo="pelicula", limit=5)

        client.search_content_by_genre.assert_called_once_with("Acción", "pelicula", 5)
        self.assertEqual(result, [{"id": "c1"}])


if __name__ == "__main__":
    unittest.main()
