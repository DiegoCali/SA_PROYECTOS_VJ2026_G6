from app.config import settings
from app.grpc.server import serve
from app.grpc.clients.history_client import HistoryClient
from app.grpc.clients.rating_client import RatingClient
from app.grpc.clients.catalog_client import CatalogClient
from app.health.health_server import start_health_server
from app.repositories.history_repo import GrpcHistoryRepository
from app.repositories.rating_repo import GrpcRatingRepository
from app.repositories.catalog_repo import GrpcCatalogRepository
from app.services.recommendation_engine import ContentBasedStrategy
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

    history_client = HistoryClient(settings.history_addr)
    rating_client = RatingClient(settings.rating_addr)
    catalog_client = CatalogClient(settings.catalog_addr)

    history_repo = GrpcHistoryRepository(history_client)
    rating_repo = GrpcRatingRepository(rating_client)
    catalog_repo = GrpcCatalogRepository(catalog_client)

    strategy = ContentBasedStrategy()

    start_health_server(settings.grpc_host, settings.http_port)
    serve(
        host=settings.grpc_host,
        port=settings.grpc_port,
        strategy=strategy,
        history_repo=history_repo,
        rating_repo=rating_repo,
        catalog_repo=catalog_repo,
    )


if __name__ == "__main__":
    main()
