from __future__ import annotations

from dataclasses import dataclass
import os


@dataclass(frozen=True)
class Settings:
    db_host: str = os.getenv("DB_HOST", "localhost")
    db_port: int = int(os.getenv("DB_PORT", "5432"))
    db_user: str = os.getenv("DB_USER", "postgres")
    db_password: str = os.getenv("DB_PASSWORD", "password")
    db_name: str = os.getenv("DB_NAME", "recommendation_service_db")
    grpc_host: str = os.getenv("GRPC_HOST", "0.0.0.0")
    grpc_port: int = int(os.getenv("GRPC_PORT", os.getenv("PORT", "50059")))
    http_port: int = int(os.getenv("HTTP_PORT", "3008"))

    history_service_host: str = os.getenv("HISTORY_SERVICE_HOST", "history-service")
    history_service_port: int = int(os.getenv("HISTORY_SERVICE_PORT", "50057"))

    rating_service_host: str = os.getenv("RATING_SERVICE_HOST", "rating-service")
    rating_service_port: int = int(os.getenv("RATING_SERVICE_PORT", "50055"))

    catalog_service_host: str = os.getenv("CATALOG_SERVICE_HOST", "catalog-service")
    catalog_service_port: int = int(os.getenv("CATALOG_SERVICE_PORT", "50053"))

    @property
    def dsn(self) -> str:
        return (
            f"host={self.db_host} port={self.db_port} dbname={self.db_name} "
            f"user={self.db_user} password={self.db_password}"
        )

    @property
    def history_addr(self) -> str:
        return f"{self.history_service_host}:{self.history_service_port}"

    @property
    def rating_addr(self) -> str:
        return f"{self.rating_service_host}:{self.rating_service_port}"

    @property
    def catalog_addr(self) -> str:
        return f"{self.catalog_service_host}:{self.catalog_service_port}"


settings = Settings()
