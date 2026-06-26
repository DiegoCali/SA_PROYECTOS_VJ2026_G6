import unittest
from datetime import datetime, timezone

from app.services.rating_service import RatingService, to_unix_millis


class FakeDatabase:
    def __init__(self):
        self.fetch_one_result = None
        self.fetch_all_result = []
        self.fetch_one_calls = []
        self.fetch_all_calls = []
        self.execute_calls = []

    def fetch_one(self, query, params=()):
        self.fetch_one_calls.append((query, tuple(params)))
        return self.fetch_one_result

    def fetch_all(self, query, params=()):
        self.fetch_all_calls.append((query, tuple(params)))
        return self.fetch_all_result

    def execute(self, query, params=()):
        self.execute_calls.append((query, tuple(params)))


class _Base(unittest.TestCase):
    VALID_PROFILE = "11111111-1111-1111-1111-111111111111"
    VALID_CONTENT = "content-1"


class RatingServiceTests(_Base):
    def test_upsert_rating_persists_row(self):
        db = FakeDatabase()
        db.fetch_one_result = {
            "id": "r1",
            "perfil_id": self.VALID_PROFILE,
            "contenido_id": self.VALID_CONTENT,
            "estrellas": 4,
            "recomendado": True,
        }
        service = RatingService(db)

        result = service.upsert_rating(self.VALID_PROFILE, self.VALID_CONTENT, 4, True)

        self.assertEqual(result["id"], "r1")
        self.assertEqual(len(db.fetch_one_calls), 1)
        self.assertIn("upsert_calificacion", db.fetch_one_calls[0][0])

    def test_upsert_rating_raises_when_db_returns_none(self):
        db = FakeDatabase()
        db.fetch_one_result = None
        service = RatingService(db)

        with self.assertRaises(ValueError):
            service.upsert_rating(self.VALID_PROFILE, self.VALID_CONTENT, 5, True)

    def test_upsert_rating_rejects_invalid_profile_id(self):
        db = FakeDatabase()
        service = RatingService(db)

        with self.assertRaises(ValueError):
            service.upsert_rating("not-a-uuid", self.VALID_CONTENT, 5, True)

    def test_upsert_rating_rejects_empty_content_id(self):
        db = FakeDatabase()
        service = RatingService(db)

        with self.assertRaises(ValueError):
            service.upsert_rating(self.VALID_PROFILE, "   ", 5, True)

    def test_upsert_rating_rejects_too_long_content_id(self):
        db = FakeDatabase()
        service = RatingService(db)

        with self.assertRaises(ValueError):
            service.upsert_rating(self.VALID_PROFILE, "x" * 65, 5, True)

    def test_upsert_rating_rejects_both_stars_and_recommended_none(self):
        db = FakeDatabase()
        service = RatingService(db)

        with self.assertRaises(ValueError):
            service.upsert_rating(self.VALID_PROFILE, self.VALID_CONTENT, None, None)

    def test_upsert_rating_rejects_stars_below_range(self):
        db = FakeDatabase()
        service = RatingService(db)

        with self.assertRaises(ValueError):
            service.upsert_rating(self.VALID_PROFILE, self.VALID_CONTENT, 0, None)

    def test_upsert_rating_rejects_stars_above_range(self):
        db = FakeDatabase()
        service = RatingService(db)

        with self.assertRaises(ValueError):
            service.upsert_rating(self.VALID_PROFILE, self.VALID_CONTENT, 6, None)

    def test_upsert_rating_accepts_stars_only(self):
        db = FakeDatabase()
        db.fetch_one_result = {"id": "r1"}
        service = RatingService(db)

        service.upsert_rating(self.VALID_PROFILE, self.VALID_CONTENT, 3, None)

        self.assertEqual(len(db.fetch_one_calls), 1)

    def test_upsert_rating_accepts_recommended_only(self):
        db = FakeDatabase()
        db.fetch_one_result = {"id": "r1"}
        service = RatingService(db)

        service.upsert_rating(self.VALID_PROFILE, self.VALID_CONTENT, None, False)

        self.assertEqual(len(db.fetch_one_calls), 1)

    def test_get_profile_rating_returns_row(self):
        db = FakeDatabase()
        db.fetch_one_result = {"id": "r1", "estrellas": 5}
        service = RatingService(db)

        result = service.get_profile_rating(self.VALID_PROFILE, self.VALID_CONTENT)

        self.assertEqual(result["estrellas"], 5)
        self.assertIn("calificaciones", db.fetch_one_calls[0][0])

    def test_get_profile_rating_returns_none_when_missing(self):
        db = FakeDatabase()
        service = RatingService(db)

        result = service.get_profile_rating(self.VALID_PROFILE, self.VALID_CONTENT)

        self.assertIsNone(result)

    def test_get_profile_rating_rejects_invalid_profile_id(self):
        db = FakeDatabase()
        service = RatingService(db)

        with self.assertRaises(ValueError):
            service.get_profile_rating("not-a-uuid", self.VALID_CONTENT)

    def test_get_profile_rating_rejects_empty_content_id(self):
        db = FakeDatabase()
        service = RatingService(db)

        with self.assertRaises(ValueError):
            service.get_profile_rating(self.VALID_PROFILE, "")

    def test_list_profile_ratings_returns_rows(self):
        db = FakeDatabase()
        db.fetch_all_result = [{"id": "r1"}, {"id": "r2"}]
        service = RatingService(db)

        result = service.list_profile_ratings(self.VALID_PROFILE)

        self.assertEqual(len(result), 2)
        self.assertIn("calificaciones", db.fetch_all_calls[0][0])

    def test_list_profile_ratings_rejects_invalid_profile_id(self):
        db = FakeDatabase()
        service = RatingService(db)

        with self.assertRaises(ValueError):
            service.list_profile_ratings("bad")

    def test_get_content_summary_returns_row_when_present(self):
        db = FakeDatabase()
        db.fetch_one_result = {
            "contenido_id": self.VALID_CONTENT,
            "total_calificaciones": 3,
            "total_calificaciones_estrellas": 12,
            "total_recomendaciones": 2,
            "total_recomendaciones_positivas": 2,
            "total_recomendaciones_negativas": 0,
            "promedio_estrellas": 4.0,
            "porcentaje_recomendacion": 100.0,
        }
        service = RatingService(db)

        result = service.get_content_summary(self.VALID_CONTENT)

        self.assertEqual(result["total_calificaciones"], 3)
        self.assertEqual(result["promedio_estrellas"], 4.0)

    def test_get_content_summary_returns_default_when_missing(self):
        db = FakeDatabase()
        service = RatingService(db)

        result = service.get_content_summary(self.VALID_CONTENT)

        self.assertEqual(result["total_calificaciones"], 0)
        self.assertEqual(result["contenido_id"], self.VALID_CONTENT)

    def test_get_content_summary_rejects_empty_content_id(self):
        db = FakeDatabase()
        service = RatingService(db)

        with self.assertRaises(ValueError):
            service.get_content_summary("")

    def test_get_content_summaries_returns_aggregated_list(self):
        db = FakeDatabase()
        db.fetch_all_result = [
            {
                "contenido_id": "a",
                "total_calificaciones": 1,
                "total_calificaciones_estrellas": 4,
                "total_recomendaciones": 0,
                "total_recomendaciones_positivas": 0,
                "total_recomendaciones_negativas": 0,
                "promedio_estrellas": 4.0,
                "porcentaje_recomendacion": 0.0,
            }
        ]
        service = RatingService(db)

        result = service.get_content_summaries(["a", "b"])

        self.assertEqual(len(result), 2)
        self.assertEqual(result[0]["contenido_id"], "a")
        self.assertEqual(result[1]["total_calificaciones"], 0)

    def test_get_content_summaries_returns_empty_list_for_empty_input(self):
        db = FakeDatabase()
        service = RatingService(db)

        result = service.get_content_summaries([])

        self.assertEqual(result, [])

    def test_get_content_summaries_skips_invalid_ids_via_validate(self):
        db = FakeDatabase()
        service = RatingService(db)

        with self.assertRaises(ValueError):
            service.get_content_summaries([""])

    def test_delete_rating_executes_delete(self):
        db = FakeDatabase()
        service = RatingService(db)

        service.delete_rating(self.VALID_PROFILE, self.VALID_CONTENT)

        self.assertEqual(len(db.execute_calls), 1)
        self.assertIn("DELETE", db.execute_calls[0][0])

    def test_delete_rating_rejects_invalid_profile_id(self):
        db = FakeDatabase()
        service = RatingService(db)

        with self.assertRaises(ValueError):
            service.delete_rating("not-uuid", self.VALID_CONTENT)

    def test_delete_rating_rejects_empty_content_id(self):
        db = FakeDatabase()
        service = RatingService(db)

        with self.assertRaises(ValueError):
            service.delete_rating(self.VALID_PROFILE, "")


class ToUnixMillisTests(unittest.TestCase):
    def test_returns_zero_for_none(self):
        self.assertEqual(to_unix_millis(None), 0)

    def test_handles_naive_datetime(self):
        value = datetime(2026, 1, 1, 0, 0, 0)
        self.assertGreater(to_unix_millis(value), 0)

    def test_handles_aware_datetime(self):
        value = datetime(2026, 1, 1, 0, 0, 0, tzinfo=timezone.utc)
        self.assertGreater(to_unix_millis(value), 0)


if __name__ == "__main__":
    unittest.main()
