from app.config import settings
from app.db import Database
from app.grpc_server import serve
from app.service import RatingService


def main() -> None:
    database = Database(settings.dsn)
    database.wait_until_ready()
    service = RatingService(database)
    serve(settings.grpc_host, settings.grpc_port, service)


if __name__ == "__main__":
    main()
