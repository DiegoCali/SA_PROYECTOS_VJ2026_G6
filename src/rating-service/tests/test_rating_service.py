import unittest
from dataclasses import dataclass

from app.services.rating_service import RatingService, to_unix_millis


@dataclass
class FakeDatabase:
    fetch_one_result: dict | None = None
    fetch_all_result: list[dict] | None = None

    def __post_init__(self) -> None:
        self.fetch_one_calls: list[tuple[str, tuple]] = []
        self.fetch_all_calls: list[tuple[str, tuple]] = []
        self.execute_calls: list[tuple[str, tuple]] = []

    def fetch_one(self, query: str, params=()):
        self.fetch_one_calls.append((query, tuple(params)))
        return self.fetch_one_result

    def fetch_all(self, query: str, params=()):
        self.fetch_all_calls.append((query, tuple(params)))
        return self.fetch_all_result or []

    def execute(self, query: str, params=()):
        self.execute_calls.append((query, tuple(params)))


class RatingServiceTests(unittest.TestCase):
    def test_upsert_rating_validates_payload_and_persists(self):
        db = FakeDatabase(fetch_one_result={"id": "rating-1", "stars": 5})
        service = RatingService(db)

        result = service.upsert_rating(
            "11111111-1111-1111-1111-111111111111",
            "content-1",
            5,
            True,
        )

        self.assertEqual(result, {"id": "rating-1", "stars": 5})
        self.assertEqual(len(db.fetch_one_calls), 1)

    def test_upsert_rating_rejects_invalid_payload(self):
        db = FakeDatabase()
        service = RatingService(db)

        with self.assertRaises(ValueError):
            service.upsert_rating(
                "11111111-1111-1111-1111-111111111111",
                "content-1",
                None,
                None,
            )

    def test_get_content_summary_returns_default_when_missing(self):
        db = FakeDatabase(fetch_one_result=None)
        service = RatingService(db)

        summary = service.get_content_summary("content-1")

        self.assertEqual(summary["contenido_id"], "content-1")
        self.assertEqual(summary["total_calificaciones"], 0)

    def test_get_content_summaries_falls_back_to_single_summary(self):
        db = FakeDatabase(fetch_all_result=[{"contenido_id": "content-1", "total_calificaciones": 2}])
        service = RatingService(db)

        summaries = service.get_content_summaries(["content-1", "content-2"])

        self.assertEqual(len(summaries), 2)
        self.assertEqual(summaries[0]["contenido_id"], "content-1")
        self.assertEqual(summaries[1]["contenido_id"], "content-2")

    def test_delete_rating_executes_delete(self):
        db = FakeDatabase()
        service = RatingService(db)

        service.delete_rating("11111111-1111-1111-1111-111111111111", "content-1")

        self.assertEqual(len(db.execute_calls), 1)

    def test_to_unix_millis_handles_naive_datetime(self):
        from datetime import datetime

        value = datetime(2026, 1, 1, 0, 0, 0)
        self.assertGreater(to_unix_millis(value), 0)


if __name__ == "__main__":
    unittest.main()