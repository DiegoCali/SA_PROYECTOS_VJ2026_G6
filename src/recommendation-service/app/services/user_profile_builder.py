from __future__ import annotations

from collections import Counter


class UserProfileBuilder:
    def __init__(self, history_weight: float = 1.0, rating_weight: float = 2.0, min_stars: int = 4):
        self._history_weight = history_weight
        self._rating_weight = rating_weight
        self._min_stars = min_stars

    def build_genre_vector(
        self,
        history: list[dict],
        ratings: list[dict],
        catalog_repo,
    ) -> Counter[str]:
        genre_scores: Counter[str] = Counter()

        for h in history:
            cid = h["contenido_id"]
            progress_ratio = h["progreso_segundos"] / max(h["duracion_total_segundos"], 1)
            detail = catalog_repo.get_content_detail(cid)
            if detail is None:
                continue
            weight = self._history_weight * (1.0 + progress_ratio)
            for genre in detail.get("generos", []):
                genre_key = genre.lower().strip()
                genre_scores[genre_key] += weight

        for r in ratings:
            cid = r["contenido_id"]
            detail = catalog_repo.get_content_detail(cid)
            if detail is None:
                continue

            signal = self._rating_signal(r)
            if signal == 0:
                continue

            weight = self._rating_weight * signal
            for genre in detail.get("generos", []):
                genre_key = genre.lower().strip()
                genre_scores[genre_key] += weight

        return genre_scores

    def _rating_signal(self, rating: dict) -> float:
        signal = 0.0

        stars = rating.get("estrellas")
        if rating.get("has_stars") and stars is not None:
            signal += (stars - 3) / 2

        if rating.get("has_recommended"):
            signal += 0.75 if rating.get("recomendado") else -0.75

        return signal

    def get_rated_content_ids(self, ratings: list[dict]) -> set[str]:
        return {r["contenido_id"] for r in ratings}

    def get_watched_content_ids(self, history: list[dict]) -> set[str]:
        return {h["contenido_id"] for h in history}
