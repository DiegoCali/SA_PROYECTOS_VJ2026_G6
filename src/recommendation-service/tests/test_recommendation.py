from __future__ import annotations

from collections import Counter

from app.services.content_analyzer import ContentAnalyzer
from app.services.user_profile_builder import UserProfileBuilder
from app.services.recommendation_engine import ContentBasedStrategy


class FakeCatalogRepo:
    def __init__(self, content_store: dict[str, dict]):
        self._store = content_store

    def get_content_detail(self, content_id: str) -> dict | None:
        return self._store.get(content_id)

    def search_content_by_genre(
        self, genero: str, tipo: str | None, limit: int
    ) -> list[dict]:
        results = []
        for c in self._store.values():
            if genero.lower() in [g.lower() for g in c.get("generos", [])]:
                results.append(c)
        return results[:limit]


class FakeHistoryRepo:
    def __init__(self, history: list[dict]):
        self._history = history

    def get_recent_history(self, profile_id: str, limit: int) -> list[dict]:
        return self._history[:limit]


class FakeRatingRepo:
    def __init__(self, ratings: list[dict]):
        self._ratings = ratings

    def get_profile_ratings(self, profile_id: str) -> list[dict]:
        return self._ratings


def _make_content(cid: str, genres: list[str]) -> dict:
    return {
        "id": cid,
        "titulo": f"Title {cid}",
        "sinopsis": "Sinopsis",
        "tipo_contenido": "pelicula",
        "anio_estreno": 2020,
        "duracion_minutos": 120,
        "clasificacion_edad": "G",
        "url_poster": "",
        "generos": genres,
    }


class TestContentAnalyzer:
    def test_cosine_similarity_identical(self):
        analyzer = ContentAnalyzer()
        vec = {"accion": 1.0, "drama": 0.5}
        assert abs(analyzer.cosine_similarity(vec, vec) - 1.0) < 1e-9

    def test_cosine_similarity_orthogonal(self):
        analyzer = ContentAnalyzer()
        a = {"accion": 1.0}
        b = {"comedia": 1.0}
        assert analyzer.cosine_similarity(a, b) == 0.0

    def test_content_to_genre_vector(self):
        analyzer = ContentAnalyzer()
        content = _make_content("1", ["Acción", "Drama"])
        vec = analyzer.content_to_genre_vector(content)
        assert vec == {"acción": 1.0, "drama": 1.0}

    def test_compute_score(self):
        analyzer = ContentAnalyzer()
        content = _make_content("1", ["Acción", "Drama"])
        user_vec = {"acción": 2.0, "drama": 1.0, "comedia": 0.5}
        score, matching = analyzer.compute_score(content, user_vec)
        assert score > 0
        assert "acción" in matching
        assert "drama" in matching


class TestUserProfileBuilder:
    def test_build_genre_vector_from_history(self):
        builder = UserProfileBuilder(history_weight=1.0)
        catalog = FakeCatalogRepo(
            {
                "c1": _make_content("c1", ["Acción"]),
                "c2": _make_content("c2", ["Drama"]),
            }
        )
        history = [
            {
                "contenido_id": "c1",
                "progreso_segundos": 60,
                "duracion_total_segundos": 120,
            },
            {
                "contenido_id": "c2",
                "progreso_segundos": 120,
                "duracion_total_segundos": 120,
            },
        ]
        ratings = []
        vec = builder.build_genre_vector(history, ratings, catalog)
        assert vec["acción"] > 0
        assert vec["drama"] > 0

    def test_get_rated_content_ids(self):
        builder = UserProfileBuilder()
        ratings = [
            {"contenido_id": "c1", "estrellas": 5},
            {"contenido_id": "c2", "estrellas": 3},
        ]
        ids = builder.get_rated_content_ids(ratings)
        assert ids == {"c1", "c2"}

    def test_positive_rating_counts_without_history(self):
        builder = UserProfileBuilder(rating_weight=2.0)
        catalog = FakeCatalogRepo(
            {
                "c1": _make_content("c1", ["Acción", "Drama"]),
            }
        )
        vec = builder.build_genre_vector(
            [],
            [
                {
                    "contenido_id": "c1",
                    "estrellas": 5,
                    "recomendado": True,
                    "has_stars": True,
                    "has_recommended": True,
                }
            ],
            catalog,
        )
        assert vec["acción"] > 0
        assert vec["drama"] > 0

    def test_negative_rating_penalizes_genres(self):
        builder = UserProfileBuilder(rating_weight=2.0)
        catalog = FakeCatalogRepo(
            {
                "c1": _make_content("c1", ["Terror"]),
            }
        )
        vec = builder.build_genre_vector(
            [],
            [
                {
                    "contenido_id": "c1",
                    "estrellas": 1,
                    "recomendado": False,
                    "has_stars": True,
                    "has_recommended": True,
                }
            ],
            catalog,
        )
        assert vec["terror"] < 0


class TestContentBasedStrategy:
    def test_recommend_excludes_watched_and_rated(self):
        catalog = FakeCatalogRepo(
            {
                "c1": _make_content("c1", ["Acción"]),
                "c2": _make_content("c2", ["Drama"]),
                "c3": _make_content("c3", ["Acción", "Drama"]),
                "c4": _make_content("c4", ["Comedia"]),
            }
        )
        history = FakeHistoryRepo(
            [
                {
                    "contenido_id": "c1",
                    "progreso_segundos": 120,
                    "duracion_total_segundos": 120,
                },
            ]
        )
        ratings = FakeRatingRepo(
            [
                {"contenido_id": "c2", "estrellas": 5, "recomendado": True},
            ]
        )
        strategy = ContentBasedStrategy()
        results = strategy.recommend(
            "profile-1",
            limit=5,
            history_repo=history,
            rating_repo=ratings,
            catalog_repo=catalog,
        )
        result_ids = {r["content_id"] for r in results}
        assert "c1" not in result_ids
        assert "c2" not in result_ids

    def test_recommend_returns_scored_items(self):
        catalog = FakeCatalogRepo(
            {
                "c1": _make_content("c1", ["Acción", "Drama"]),
                "c2": _make_content("c2", ["Acción"]),
                "c3": _make_content("c3", ["Drama"]),
            }
        )
        history = FakeHistoryRepo(
            [
                {
                    "contenido_id": "c1",
                    "progreso_segundos": 120,
                    "duracion_total_segundos": 120,
                },
            ]
        )
        ratings = FakeRatingRepo([])
        strategy = ContentBasedStrategy()
        results = strategy.recommend(
            "profile-1",
            limit=3,
            history_repo=history,
            rating_repo=ratings,
            catalog_repo=catalog,
        )
        assert len(results) > 0
        for r in results:
            assert "content_id" in r
            assert "score" in r
            assert r["score"] > 0

    def test_recommend_fallback_on_empty_genre_vector(self):
        catalog = FakeCatalogRepo(
            {
                "c1": _make_content("c1", ["Acción"]),
                "c2": _make_content("c2", ["Drama"]),
            }
        )
        history = FakeHistoryRepo([])
        ratings = FakeRatingRepo([])
        strategy = ContentBasedStrategy()
        results = strategy.recommend(
            "profile-1",
            limit=5,
            history_repo=history,
            rating_repo=ratings,
            catalog_repo=catalog,
        )
        assert len(results) > 0
        for r in results:
            assert r["score"] == 0.3

    def test_positive_rating_without_history_generates_recommendations(self):
        catalog = FakeCatalogRepo(
            {
                "c1": _make_content("c1", ["Acción", "Drama"]),
                "c2": _make_content("c2", ["Acción"]),
                "c3": _make_content("c3", ["Drama"]),
            }
        )
        history = FakeHistoryRepo([])
        ratings = FakeRatingRepo(
            [
                {
                    "contenido_id": "c1",
                    "estrellas": 5,
                    "recomendado": True,
                    "has_stars": True,
                    "has_recommended": True,
                }
            ]
        )
        strategy = ContentBasedStrategy()
        results = strategy.recommend(
            "profile-1",
            limit=3,
            history_repo=history,
            rating_repo=ratings,
            catalog_repo=catalog,
        )
        assert len(results) > 0
        assert all(r["content_id"] != "c1" for r in results)
