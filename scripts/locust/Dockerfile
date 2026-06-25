FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

ARG LOCUST_UID=1000
ARG LOCUST_GID=1000

RUN apt-get update \
    && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*

RUN pip install --no-cache-dir locust

COPY scripts/locust/locustfile.py .
COPY scripts/locust/prepare_users.py .
COPY scripts/locust/run_test.sh .

RUN chmod +x /app/run_test.sh

RUN groupadd --gid "${LOCUST_GID}" appgroup && \
    useradd --uid "${LOCUST_UID}" --gid appgroup --create-home locustuser && \
    mkdir -p /reports && chown -R locustuser:appgroup /app /reports

USER locustuser

VOLUME ["/reports"]

CMD ["sleep", "infinity"]
