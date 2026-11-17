# Install uv
FROM dhi.io/python:3.13.18-debian13-dev AS builder
COPY --from=dhi.io/uv:0 /uv /uvx /bin/

# Use the system Python across both stages
ENV UV_PYTHON_DOWNLOADS=0

# Change the working directory to the `app` directory
WORKDIR /app

# Install dependencies
RUN --mount=type=cache,target=/root/.cache/uv \
    --mount=type=bind,source=uv.lock,target=uv.lock \
    uv sync --frozen --no-install-project --no-editable

# Copy the project into the intermediate image
COPY . /app

# Sync the project
RUN --mount=type=cache,target=/root/.cache/uv \
    uv sync --locked --no-editable

FROM dhi.io/python:3.13.18-debian13

WORKDIR /app

# Copy the environment, but not the source code
COPY --from=builder /app/.venv /app/.venv

COPY . /app

EXPOSE 8000

ARG COOKIE_DOMAIN
ARG COOKIE_SECURE
ARG LEARN_AUTH_CLIENT_ORIGIN
ARG POSTGRES_HOST
ARG POSTGRES_PORT
ARG POSTGRES_USER
ARG POSTGRES_PASSWORD
ARG POSTGRES_DATABASE_NAME_NOTE_SERVICE

# Fail fast at build time using exec-form (bypasses missing /bin/sh)
RUN ["/app/.venv/bin/python", "-c", "from settings import settings; print('Production config validated.')"]

# Run the application
# CMD ["/app/.venv/bin/docker-fastapi"]
# Run the application.
CMD ["/app/.venv/bin/fastapi", "run", "/app/main.py", "--port", "8000", "--host", "0.0.0.0"]
