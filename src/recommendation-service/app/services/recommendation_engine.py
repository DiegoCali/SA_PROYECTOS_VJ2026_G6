from __future__ import annotations

from app.services.interfaces import (
    CatalogRepository,
    HistoryRepository,
    RatingRepository,
    RecommendationStrategy,
)
from app.services.content_analyzer import ContentAnalyzer
from app.services.user_profile_builder import UserProfileBuilder


class ContentBasedStrategy(RecommendationStrategy):
    def __init__(self):
        self._profile_builder = UserProfileBuilder()
        self._analyzer = ContentAnalyzer()

    def recommend(
        self,
        profile_id: str,
        limit: int,
        history_repo: HistoryRepository,
        rating_repo: RatingRepository,
        catalog_repo: CatalogRepository,
    ) -> list[dict]:
        history = history_repo.get_recent_history(profile_id, limit=30)
        ratings = rating_repo.get_profile_ratings(profile_id)

        excluded_ids = (
            self._profile_builder.get_watched_content_ids(history)
            | self._profile_builder.get_rated_content_ids(ratings)
        )

        user_genre_vector = self._profile_builder.build_genre_vector(
            history, ratings, catalog_repo
        )

        if not user_genre_vector:
            return self._fallback_recommendations(catalog_repo, excluded_ids, limit)

        top_genres = [g for g, _ in user_genre_vector.most_common(5)]

        candidates: dict[str, dict] = {}
        for genre in top_genres:
            results = catalog_repo.search_content_by_genre(
                self._to_catalog_genre_name(genre),
                tipo=None,
                limit=50,
            )
            for item in results:
                if item["id"] not in excluded_ids and item["id"] not in candidates:
                    candidates[item["id"]] = item

        scored = []
        genre_vector_dict = dict(user_genre_vector)
        for content in candidates.values():
            score, matching_genres = self._analyzer.compute_score(content, genre_vector_dict)
            if score > 0:
                scored.append((score, matching_genres, content))

        scored.sort(key=lambda x: x[0], reverse=True)

        recommendations = []
        reasons = [
            "Basado en tu interés en géneros similares",
            "Porque te gustó contenido parecido",
            "Recomendado por tus preferencias",
        ]
        for i, (score, matching_genres, content) in enumerate(scored[:limit]):
            recommendations.append({
                "content_id": content["id"],
                "score": round(score, 4),
                "reason": reasons[i % len(reasons)],
                "matching_genres": [
                    self._to_catalog_genre_name(genre) for genre in matching_genres[:3]
                ],
            })

        return recommendations

    def _fallback_recommendations(
        self, catalog_repo: CatalogRepository, excluded_ids: set[str], limit: int
    ) -> list[dict]:
        fallback_genres = ["Acción", "Drama", "Comedia", "Ciencia Ficción"]
        results = []
        for genre in fallback_genres:
            items = catalog_repo.search_content_by_genre(genre, tipo=None, limit=5)
            for item in items:
                if item["id"] not in excluded_ids:
                    results.append({
                        "content_id": item["id"],
                        "score": 0.3,
                        "reason": "Descubre contenido popular",
                        "matching_genres": [genre],
                    })
        return results[:limit]

    def _to_catalog_genre_name(self, genre: str) -> str:
        normalized = genre.strip().lower()
        genre_map = {
            "acción": "Acción",
            "drama": "Drama",
            "comedia": "Comedia",
            "terror": "Terror",
            "ciencia ficción": "Ciencia Ficción",
            "romance": "Romance",
            "animación": "Animación",
            "documental": "Documental",
            "thriller": "Thriller",
            "fantasía": "Fantasía",
        }
        return genre_map.get(normalized, genre.strip().title())
