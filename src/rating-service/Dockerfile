FROM python:3.12-slim AS builder

WORKDIR /app

COPY src/rating-service/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY src/rating-service/app ./app
COPY src/rating-service/proto ./proto

FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

RUN groupadd -r appgroup && useradd -r -g appgroup appuser

WORKDIR /app

COPY --from=builder /usr/local/lib/python3.12/site-packages /usr/local/lib/python3.12/site-packages
COPY --from=builder /usr/local/bin /usr/local/bin
COPY --from=builder /app/app ./app
COPY --from=builder /app/proto ./proto

RUN chown -R appuser:appgroup /app

USER appuser

EXPOSE 50055 3005

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://localhost:3005/health')" || exit 1

CMD ["python", "-m", "app.main"]
