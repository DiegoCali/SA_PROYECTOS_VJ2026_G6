FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

COPY src/rating-service/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY src/rating-service/app ./app
COPY src/rating-service/proto ./proto

CMD ["python", "-m", "app.main"]
