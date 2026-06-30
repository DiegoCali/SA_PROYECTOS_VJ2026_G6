from __future__ import annotations

from abc import ABC, abstractmethod


class HistoryRepository(ABC):
    @abstractmethod
    def get_recent_history(self, profile_id: str, limit: int) -> list[dict]:
        ...


class RatingRepository(ABC):
    @abstractmethod
    def get_profile_ratings(self, profile_id: str) -> list[dict]:
        ...


class CatalogRepository(ABC):
    @abstractmethod
    def get_content_detail(self, content_id: str) -> dict | None:
        ...

    @abstractmethod
    def search_content_by_genre(self, genero: str, tipo: str | None, limit: int) -> list[dict]:
        ...


class RecommendationStrategy(ABC):
    @abstractmethod
    def recommend(
        self,
        profile_id: str,
        limit: int,
        history_repo: HistoryRepository,
        rating_repo: RatingRepository,
        catalog_repo: CatalogRepository,
    ) -> list[dict]:
        ...
