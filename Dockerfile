# Growth Pilot: one image serves the API, the admin and the built React app.

# 1. Build the frontend
FROM node:22-alpine AS frontend
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# 2. Python app
FROM python:3.14-slim
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    DEBUG=false
WORKDIR /app/backend
COPY backend/requirements.txt ./
RUN pip install -r requirements.txt
COPY backend/ ./
COPY --from=frontend /app/frontend/dist /app/frontend/dist
# collectstatic needs a key to import settings; the real one comes from the environment at runtime.
RUN SECRET_KEY=build-only python manage.py collectstatic --noinput \
    && python -m whitenoise.compress /app/frontend/dist \
    && mkdir -p media && useradd --create-home --uid 1000 app && chown -R app /app
USER app
EXPOSE 8000
# Threads keep the streaming coach chat from blocking other requests.
CMD ["sh", "-c", "python manage.py migrate --noinput && gunicorn config.wsgi --bind 0.0.0.0:${PORT:-8000} --worker-class gthread --workers ${WEB_WORKERS:-2} --threads 8 --timeout 120 --access-logfile -"]
