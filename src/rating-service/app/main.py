from app.config import settings
from app.grpc.server import serve
from app.repositories.database import Database
from app.services.rating_service import RatingService


def main() -> None:
    database = Database(settings.dsn)
    database.wait_until_ready()
    service = RatingService(database)
    serve(settings.grpc_host, settings.grpc_port, service)


if __name__ == "__main__":
    main()
