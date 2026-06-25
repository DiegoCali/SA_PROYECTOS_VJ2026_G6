from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any
from uuid import UUID

from app.repositories.database import Database


@dataclass
class RatingService:
    db: Database

    def upsert_rating(
        self,
        profile_id: str,
        content_id: str,
        stars: int | None,
        recommended: bool | None,
    ) -> dict[str, Any]:
        self._validate_profile_id(profile_id)
        self._validate_content_id(content_id)
        self._validate_payload(stars, recommended)

        row = self.db.fetch_one(
            "SELECT * FROM upsert_calificacion(%s, %s, %s, %s)",
            (profile_id, content_id, stars, recommended),
        )
        if row is None:
            raise ValueError("No se pudo registrar la calificación")
        return row

    def get_profile_rating(self, profile_id: str, content_id: str) -> dict[str, Any] | None:
        self._validate_profile_id(profile_id)
        self._validate_content_id(content_id)
        return self.db.fetch_one(
            "SELECT * FROM calificaciones WHERE perfil_id = %s AND contenido_id = %s",
            (profile_id, content_id),
        )

    def list_profile_ratings(self, profile_id: str) -> list[dict[str, Any]]:
        self._validate_profile_id(profile_id)
        return self.db.fetch_all(
            "SELECT * FROM calificaciones WHERE perfil_id = %s ORDER BY update_at DESC",
            (profile_id,),
        )

    def get_content_summary(self, content_id: str) -> dict[str, Any]:
        self._validate_content_id(content_id)
        row = self.db.fetch_one(
            "SELECT * FROM vw_resumen_calificaciones WHERE contenido_id = %s",
            (content_id,),
        )
        return row or {
            "contenido_id": content_id,
            "total_calificaciones": 0,
            "total_calificaciones_estrellas": 0,
            "total_recomendaciones": 0,
            "total_recomendaciones_positivas": 0,
            "total_recomendaciones_negativas": 0,
            "promedio_estrellas": 0,
            "porcentaje_recomendacion": 0,
        }

    def get_content_summaries(self, content_ids: list[str]) -> list[dict[str, Any]]:
        normalized_ids = [self._validate_content_id(content_id) for content_id in content_ids]
        if not normalized_ids:
            return []

        rows = self.db.fetch_all(
            "SELECT * FROM vw_resumen_calificaciones WHERE contenido_id = ANY(%s)",
            (normalized_ids,),
        )
        by_content = {row["contenido_id"]: row for row in rows}
        return [by_content.get(content_id) or self.get_content_summary(content_id) for content_id in normalized_ids]

    def delete_rating(self, profile_id: str, content_id: str) -> None:
        self._validate_profile_id(profile_id)
        self._validate_content_id(content_id)
        self.db.execute(
            "DELETE FROM calificaciones WHERE perfil_id = %s AND contenido_id = %s",
            (profile_id, content_id),
        )

    def _validate_profile_id(self, profile_id: str) -> str:
        try:
            UUID(profile_id)
        except ValueError as error:
            raise ValueError("profile_id debe ser un UUID válido") from error
        return profile_id

    def _validate_content_id(self, content_id: str) -> str:
        normalized = content_id.strip()
        if not normalized:
            raise ValueError("content_id es requerido")
        if len(normalized) > 64:
            raise ValueError("content_id excede la longitud permitida")
        return normalized

    def _validate_payload(self, stars: int | None, recommended: bool | None) -> None:
        if stars is None and recommended is None:
            raise ValueError("Se requiere al menos estrellas o recomendado")
        if stars is not None and not 1 <= stars <= 5:
            raise ValueError("stars debe estar entre 1 y 5")


def to_unix_millis(value: datetime | None) -> int:
    if value is None:
        return 0
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    return int(value.timestamp() * 1000)
