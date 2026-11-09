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
