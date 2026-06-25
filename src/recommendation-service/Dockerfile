FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

COPY src/recommendation-service/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY src/recommendation-service/app ./app
COPY src/recommendation-service/proto ./proto

CMD ["python", "-m", "app.main"]
