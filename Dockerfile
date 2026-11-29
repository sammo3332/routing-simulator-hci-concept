FROM node:22-alpine AS frontend-build

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html vite.config.js ./
COPY public ./public
COPY src ./src
# Dieses Image ist die öffentliche Demo der Weiterentwicklung: Der Build zeigt
# die Kennzeichnung „Weiterentwicklung nach der Abgabe“.
ENV VITE_DEMO=weiterentwicklung
RUN npm run build

FROM python:3.12-slim AS runtime

# FRV_*: Schutzgrenzen der öffentlichen Demo (siehe backend/api.py,
# docs/DEPLOYMENT.md). Uploads bis 1 MiB, höchstens 300 Knoten und 1000 Kanten,
# höchstens 100 gleichzeitig gehaltene Sitzungen im Arbeitsspeicher,
# Zeitgrenze der Ausfallsuche, Suchmaschinen werden ausgeschlossen.
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    FRV_MAX_UPLOAD_BYTES=1048576 \
    FRV_MAX_NODES=300 \
    FRV_MAX_EDGES=1000 \
    FRV_MAX_SESSIONS=100 \
    FRV_MAX_SEARCH_SECONDS=20 \
    FRV_NOINDEX=1

WORKDIR /app
COPY requirements-lock.txt ./
RUN python -m pip install --no-cache-dir --require-hashes -r requirements-lock.txt
COPY backend ./backend
COPY --from=frontend-build /app/dist ./dist

RUN addgroup --system app && adduser --system --ingroup app app \
    && chown -R app:app /app
USER app

EXPOSE 8000
CMD ["sh", "-c", "exec python -m uvicorn backend.api:app --host 0.0.0.0 --port ${PORT:-8000}"]
