## Development Workflow: Live Reloading & Config Watching

This repository uses a dual-watcher setup to eliminate manual restarts when modifying code, environment variables, or service configurations.

### The Problem

* **Docker Compose `--watch`** only tracks application source files mapped inside a service's `develop.watch` block. It does not monitor `.env` or Compose configuration files.
* **Environment variables and Compose definitions** are evaluated strictly once at launch. Changing an environment variable in `.env` or an included `compose.yaml` requires manually stopping the process, rebuilding, and re-running Compose.

---

### The Architecture: Dual-Layer Watching

We decouple configuration updates from application code synchronization:

```
┌────────────────────────────────────────────────────────┐
│ Outer Layer: watchfiles (.env, **/compose.yaml)        │
│   Triggers: Config/Env reload + image pruning          │
│                                                        │
│   ┌────────────────────────────────────────────────┐   │
│   │ Inner Layer: docker compose up --watch         │   │
│   │   Triggers: In-container live file sync        │   │
│   │   Displays: Interactive foreground logs        │   │
│   └────────────────────────────────────────────────┘   │
└────────────────────────────────────────────────────────┘
```

1. **Outer Watcher (`watchfiles`)**: Monitors `.env` and all `**/compose.yaml` files recursively. When an environment variable or Compose definition changes, it transparently triggers an in-place configuration reload and cleans up stale images.
2. **Inner Watcher (`docker compose up --watch`)**: Handles real-time file sync directly into running containers for application code without full container restarts.
3. **Automated Teardown**: Intercepts `Ctrl+C` (`SIGINT`/`SIGTERM`/`EXIT`) to automatically run `docker compose down --remove-orphans`, preventing orphan daemon containers or networks from lingering in the background.

---

### Prerequisites

* [Docker Compose](https://docs.docker.com/compose/) v2.22.0 or later (with Compose Watch support).
* [`uv`](https://docs.astral.sh/uv/) with `watchfiles` installed:
  ```bash
  uv tool install watchfiles
  ```

---

### Shell Setup

#### For Fish Shell Users

Run this in your terminal to define and persist `dockerwatch`:

```fish
function dockerwatch
    sh -c '
        cleanup() {
            trap - INT TERM EXIT
            echo "Stopping Compose services..."
            docker compose down --remove-orphans
        }
        trap cleanup INT TERM EXIT

        watchfiles "sh -c \"docker image prune -f && docker compose up --build --remove-orphans --watch\"" "$@"
    ' -- .env **/compose.yaml
end

funcsave dockerwatch
```

#### For Bash / Zsh Users

Add the function to your `~/.bashrc` or `~/.zshrc`:

```bash
dockerwatch() {
    sh -c '
        cleanup() {
            trap - INT TERM EXIT
            echo "Stopping Compose services..."
            docker compose down --remove-orphans
        }
        trap cleanup INT TERM EXIT

        watchfiles "sh -c \"docker image prune -f && docker compose up --build --remove-orphans --watch\"" "$@"
    ' -- .env $(find . -name "compose.yaml" -not -path "*/.*/*")
}
```

---

### Daily Usage

1. **Launch the development environment:**
   ```bash
   dockerwatch
   ```
2. **Editing application code:** Handled instantly in-place by Compose Watch via container file synchronization.
3. **Editing `.env` or any `compose.yaml`:** `watchfiles` automatically catches the change, prunes dangling images, and restarts the Compose stack with the updated configuration. You can use `envy watch dev` to automatically update `.env` file.
4. **Stopping the environment:** Press `Ctrl+C`. All running containers, dangling images, and network bridges are automatically cleaned up.

# Architecture Decision Record: Configuration Ingestion, Docker Build-Time Validation, and Runtime Scopes

## 1. Context and Problem Statement
Static `.env` files and unvalidated environment strings are fragile failure points in modern web deployments. 
* In FastAPI services, missing or malformed configuration (such as CORS origins, connection strings, or service URLs) can lead to silent runtime bugs or failures only after traffic begins arriving.
* In container builds, developers must decide when configuration is validated (build time vs. startup runtime) and how parameters are supplied to Docker without leaking sensitive data into immutable image layers.

This document details the mechanics of Docker build arguments vs. environment variables, compares their Docker Compose counterparts, outlines the security and operational trade-offs, and documents the finalized implementation strategy.

---

## 2. Technical Primer: Mechanics and Scopes

### A. Dockerfile Scopes: `ARG` vs. `ENV`

| Directive | Scope & Lifecycle | Present in `RUN`? | Present in `CMD` / Runtime? | Image Layer Inspection |
| :--- | :--- | :--- | :--- | :--- |
| **`ARG`** | **Build-time only.** Exists strictly while `docker build` processes instructions. Discarded when the image write finishes. | **Yes** (as an environment variable to that specific build stage) | **No** (unset / absent) | Value recorded in image metadata history, but **not** exported to the container filesystem or runtime environment. |
| **`ENV`** | **Build-time & Runtime.** Persists permanently in the image metadata. | **Yes** | **Yes** (automatically exported to all subsequent shells, processes, and entrypoints) | Permanently visible via `docker inspect` and `docker history`. |

#### Why Not Bridge `ENV VAR=$ARG`?
Bridging an `ARG` into an `ENV` (`ENV FRONTEND_URL=$FRONTEND_URL`) permanently bakes the configuration into the image artifact. While convenient because it avoids passing the variable again at runtime, it introduces two major issues:
1. **Security Risk:** If sensitive variables (secrets, tokens, passwords) are bridged to `ENV`, they are permanently leaked into image inspection layers.
2. **Artifact Rigidity:** The image is no longer environment-agnostic; it assumes a specific deployment target and cannot be promoted across staging/production without rebuilding.

---

### B. Docker Compose Scopes: `build.args` vs. `environment`

| Compose Directive | Phase Triggered | Destination in Docker | Runtime Persistence |
| :--- | :--- | :--- | :--- |
| **`services.<name>.build.args`** | `docker compose build` / `up --build` | Injected into Dockerfile instructions declaring matching `ARG` names. | **None.** Disappears once the image artifact completes building. |
| **`services.<name>.environment`** | `docker compose up` / `run` / `start` | Injected directly into the running container process memory (`os.environ`). | **Runtime only.** Not accessible to Dockerfile `RUN` steps during image builds. |

---

## 3. Comparison of Architectural Patterns

### Pattern 1: Bridged `ARG` + `ENV` in Dockerfile
* **How it works:** `ARG VAR` $\to$ `ENV VAR=$VAR` in Dockerfile. Compose only defines `build.args`.
* **Pros:** DRY in Docker Compose (variable defined only once under `args`). The container runs with plain `docker run <image>` with zero flags.
* **Cons:** Hardcodes values into the artifact layers. Dangerous if applied to credentials. Bakes deployment URLs into what should be an environment-agnostic binary.

### Pattern 2: Decoupled Build & Runtime (Strict `ARG` + Compose `environment:`)
* **How it works:** Dockerfile declares `ARG` only for build checks. Compose provides `args:` for build and `environment:` for container execution.
* **Pros:** 
  * Zero configuration or secret residue in the image layers.
  * Image is 100% portable across staging, production, and local staging.
  * Fail-fast: Image build halts if required build arguments are absent, and runtime halts immediately on boot if runtime variables are absent.
* **Cons:** Requires variables to be passed to both phases. (Resolved cleanly via YAML anchors).

---

## 4. Final Architecture Choice & Rationale

**Decision:** We adopt **Pattern 2 (Decoupled Build & Runtime without `ENV`)**.

### Key Drivers:
1. **Security & Zero Leakage:** By completely omitting `ENV` from the Dockerfile, no configuration or credential risk is baked into immutable artifacts.
2. **True 12-Factor Compliance:** The build artifact is strictly code and dependencies. Configuration is strictly injected by the execution environment (Docker Compose, Kubernetes, or AWS ECS).
3. **Intentional Failure Without Environment:** An image failing to run when executed without environment variables is **desirable behavior**. It prevents containers from silently booting with incorrect fallbacks or stale local defaults.
4. **DRY Configuration:** YAML anchors in `docker-compose.yml` eliminate code duplication across `args` and `environment`.

---

## 5. Implementation Reference

### A. FastAPI Application Configuration (`config.py` & `main.py`)
Uses `pydantic-settings` to enforce scalar string configuration and build the CORS origin list dynamically without fragile string-parsing or splitting logic.

```python
# app/config.py
from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # Required scalar string: fails immediately if missing
    frontend_url: str

    # Optional scalar string
    admin_url: str | None = None

    model_config = SettingsConfigDict(
        extra="ignore",
        case_sensitive=False,
    )

    @property
    def cors_origins(self) -> list[str]:
        origins = [self.frontend_url]
        if self.admin_url:
            origins.append(self.admin_url)
        return origins


@lru_cache
def get_settings() -> Settings:
    return Settings()


# Evaluated at import time for fail-fast behavior
settings = get_settings()
```

```python
# app/main.py
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.config import settings

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
```

---

### B. Production Multi-Stage Dockerfile (`Dockerfile`)
Uses `ARG` to expose variables strictly to the `RUN` validation command. No `ENV` commands are used.

```dockerfile
# Stage 1: Build virtual environment
FROM dhi.io/python:3.13-dev AS builder
COPY --from=dhi.io/uv:0 /uv /uvx /bin/

ENV UV_PYTHON_DOWNLOADS=0
WORKDIR /app

RUN --mount=type=cache,target=/root/.cache/uv \
    --mount=type=bind,source=uv.lock,target=uv.lock \
    uv sync --frozen --no-install-project --no-editable

COPY . /app

RUN --mount=type=cache,target=/root/.cache/uv \
    uv sync --locked --no-editable

# Stage 2: Final Runtime Image
FROM dhi.io/python:3.13

WORKDIR /app

COPY --from=builder /app/.venv /app/.venv
COPY . /app

# Expose build arguments strictly to build layers
ARG FRONTEND_URL
ARG ADMIN_URL

# Fail-fast build step: executes Pydantic validation against ARG variables.
# Halts build with exit code 1 if required parameters are missing.
RUN /app/.venv/bin/python -c "from app.config import settings; print('Build configuration validated successfully.')"

EXPOSE 8000

CMD ["/app/.venv/bin/fastapi", "run", "/app/main.py", "--port", "8000", "--host", "0.0.0.0"]
```

---

### C. Docker Compose Orchestration (`docker-compose.yml`)
Uses YAML anchors (`&` and `*`) to map identical variables to both `build.args` and `environment` without duplication.

```yaml
services:
  authn-service:
    build:
      context: .
      args: &authn-config
        FRONTEND_URL: https://app.trevorops.dev
        ADMIN_URL: https://admin.trevorops.dev
    environment:
      # Inject the build config into runtime container environment
      <<: *authn-config
      # Runtime-only credentials that should NEVER be checked or passed at build time
      DATABASE_URL: postgresql://user:password@db:5432/authn
    ports:
      - "8000:8000"
```

---

## 6. Execution Lifecycle Summary

1. **During `docker compose build`:**
   * Compose passes `FRONTEND_URL` and `ADMIN_URL` to Docker via `args`.
   * Docker assigns them to `ARG`.
   * The `RUN /app/.venv/bin/python -c ...` layer executes. If `FRONTEND_URL` was missing, the build terminates with `pydantic_core.ValidationError`.
   * Upon build completion, `ARG` values are wiped from the final runtime container layer.

2. **During `docker compose up`:**
   * Compose injects values from `environment:` into the live container process.
   * FastAPI boots, Pydantic's `Settings()` reads `os.environ`, passes validation, and starts Uvicorn cleanly.

3. **Standalone Production Execution (Outside Compose):**
   * Can be launched using any standard runtime injection method:
     ```bash
     docker run -p 8000:8000 -e FRONTEND_URL="https://app.trevorops.dev" authn-service:latest
     # OR with an environment file
     docker run -p 8000:8000 --env-file .env.prod authn-service:latest
     ```

# How to fix `npm ci` error in Dockerfile?

In your node app folder:

```sh
docker run --rm -v (pwd):/app -w /app dhi.io/node:24-alpine3.21-dev npm install --package-lock-only
```
