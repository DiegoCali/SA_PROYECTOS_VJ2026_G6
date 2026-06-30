from app.config import settings
from app.grpc.server import serve
from app.health.health_server import start_health_server
from app.repositories.database import Database
from app.services.rating_service import RatingService
from app.common.logger import logger


def main() -> None:
    logger.set_context("Bootstrap")
    logger.info(
        "starting",
        {
            "grpc_host": settings.grpc_host,
            "grpc_port": settings.grpc_port,
            "http_port": settings.http_port,
        },
    )

    database = Database(settings.dsn)
    database.wait_until_ready()
    service = RatingService(database)
    start_health_server(settings.grpc_host, settings.http_port)
    logger.info(
        "rating-service listening",
        {"grpc_host": settings.grpc_host, "grpc_port": settings.grpc_port},
    )
    serve(settings.grpc_host, settings.grpc_port, service)


if __name__ == "__main__":
    main()
