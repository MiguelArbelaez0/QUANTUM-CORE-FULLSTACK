FROM node:24.14.1-bookworm-slim AS node
FROM python:3.12.12-slim-bookworm
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=node /usr/local/lib/node_modules /usr/local/lib/node_modules
RUN ln -s ../lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm && ln -s ../lib/node_modules/npm/bin/npx-cli.js /usr/local/bin/npx
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PRISMA_USE_GLOBAL_NODE=1 PRISMA_BINARY_CACHE_DIR=/opt/prisma
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
COPY requirements.lock .
RUN pip install --no-cache-dir -r requirements.lock
COPY schema.prisma .
RUN prisma generate --schema schema.prisma
COPY app.py db.py ./
COPY controllers ./controllers
COPY models ./models
COPY routes ./routes
COPY migrations ./migrations
COPY scripts ./scripts
RUN useradd --uid 10001 --create-home quantum && chown -R quantum:quantum /app /opt/prisma
USER quantum
EXPOSE 5000
CMD ["gunicorn", "--bind", "0.0.0.0:5000", "--workers", "2", "--threads", "1", "--timeout", "60", "app:app"]
