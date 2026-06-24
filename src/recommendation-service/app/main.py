from app.config import settings
from app.grpc.server import serve
from app.grpc.clients.history_client import HistoryClient
from app.grpc.clients.rating_client import RatingClient
from app.grpc.clients.catalog_client import CatalogClient
from app.repositories.history_repo import GrpcHistoryRepository
from app.repositories.rating_repo import GrpcRatingRepository
from app.repositories.catalog_repo import GrpcCatalogRepository
from app.services.recommendation_engine import ContentBasedStrategy


def main() -> None:
    history_client = HistoryClient(settings.history_addr)
    rating_client = RatingClient(settings.rating_addr)
    catalog_client = CatalogClient(settings.catalog_addr)

    history_repo = GrpcHistoryRepository(history_client)
    rating_repo = GrpcRatingRepository(rating_client)
    catalog_repo = GrpcCatalogRepository(catalog_client)

    strategy = ContentBasedStrategy()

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
