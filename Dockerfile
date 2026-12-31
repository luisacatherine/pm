FROM node:26-alpine AS frontend

WORKDIR /app/frontend

COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci

COPY frontend ./
RUN npm run build


FROM python:3.14-alpine3.24

# Apply security updates, and remove pip because uv installs the packages.
RUN apk upgrade --no-cache && pip uninstall -y --root-user-action=ignore pip

WORKDIR /app/backend

COPY backend/pyproject.toml backend/uv.lock ./
# uv is only mounted for this step, so it is not in the final image.
RUN --mount=from=ghcr.io/astral-sh/uv,source=/uv,target=/bin/uv \
    uv sync --locked --no-dev --no-cache

COPY backend/app ./app
COPY --from=frontend /app/frontend/out /app/frontend/out

RUN mkdir /data
ENV DATABASE_PATH=/data/pm.db

EXPOSE 8000
CMD [".venv/bin/uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
