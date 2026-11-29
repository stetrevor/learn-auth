# learn-auth — Defense-in-Depth Microservice Auth & Policy Architecture

A multi-service authentication and fine-grained authorization reference platform built with **FastAPI**, **SuperTokens**, **Cerbos (ABAC)**, **PostgreSQL**, and **React/Vite**. Designed to run identically on local/EC2 multi-network **Docker Compose** and cloud-native **Kubernetes** via [trevorops-gitops](https://github.com/stetrevor/trevorops-gitops).

* **Engineering Notes & Post-Mortems:** [trevorops.dev](https://trevorops.dev)
* **GitOps & Infrastructure Control Plane:** [stetrevor/trevorops-gitops](https://github.com/stetrevor/trevorops-gitops)

---

## Architectural Highlights

* **Decoupled AuthN vs. AuthZ:** Edge session verification is enforced via **Traefik v3 `ForwardAuth`** backed by `authn-service` and **SuperTokens Core** (`401 Unauthorized` on missing or expired sessions), while resource-level access control is evaluated dynamically by **Cerbos** Attribute-Based Access Control (`403 Forbidden` on unauthorized mutations).
* **Strict Network & Data Isolation:** Only Traefik is exposed to public traffic. `supertokens-core`, `cerbos`, and `postgres` reside exclusively on isolated internal networks (`internal` Docker bridge / Kubernetes `ClusterIP`).
* **Path-Filtered Immutable CI/CD:** GitHub Actions detects per-service changes under `apps/`, builds multi-stage container images tagged with immutable commit SHAs (`sha-<7-chars>`), validates Cerbos policies, and promotes updated tags to `trevorops-gitops`.

---

## Request & Security Flow

```mermaid
flowchart LR
    Client["React / Vite SPA<br/>(learn-auth-client)"] -->|HTTPS| Edge["Cloudflare DNS +<br/>Traefik v3 Ingress"]

    subgraph EdgeAuth["Edge Session Verification (AuthN)"]
        Edge -->|ForwardAuth Check| AuthN["authn-service<br/>(FastAPI)"]
        AuthN <--> ST["SuperTokens Core"]
    end

    Edge -->|Authenticated Request| NoteSvc["note-service<br/>(FastAPI)"]

    subgraph InternalNet["Isolated Internal Network"]
        NoteSvc <-->|ABAC Policy Check| Cerbos["Cerbos PDP<br/>(note.yaml)"]
        NoteSvc <--> DB[(PostgreSQL 16)]
        ST <--> DB
    end
```

### How a Request Traverses the Stack
1. **TLS & Preflight Handling:** Cloudflare routes traffic to Traefik v3, which terminates wildcard TLS (`cert-manager` DNS-01) and routes `OPTIONS` preflight requests without `ForwardAuth` interception to preserve browser CORS semantics.
2. **Authentication Boundary (`401`):** For protected routes on `note-service`, Traefik invokes `ForwardAuth` against `authn-service` (`/auth/verify-session`), which validates session cookies/tokens with `supertokens-core` before any request reaches application handlers.
3. **Authorization Boundary (`403`):** `note-service` keeps domain handlers thin by querying `cerbos` (`policies/cerbos/note.yaml`) to evaluate ownership and visibility rules (`is_public` vs. `author_id == principal.id`).

---

## Repository Map

```text
learn-auth/
├── apps/
│   ├── authn-service/          # FastAPI session & SuperTokens integration service
│   ├── note-service/           # FastAPI domain API enforcing Cerbos ABAC policies
│   └── learn-auth-client/      # React + Vite SPA for end-to-end auth & policy testing
├── policies/
│   └── cerbos/                 # Declarative YAML ABAC policies (validated in CI & synced to GitOps)
├── deploy/
│   └── docker-compose/         # Multi-network Docker Compose & Traefik dynamic configurations
└── .github/
    └── workflows/              # Path-filtered matrix builds, policy tests & SHA tag promotion
```

---

## Local Quickstart (Docker Compose)
## TODO: update commands to use envyy.

```bash
# 1. Configure local environment variables
cp deploy/docker-compose/.env.example deploy/docker-compose/.env

# 2. Boot isolated external/internal bridge networks and services
docker compose -f deploy/docker-compose/compose.yaml up --build -d
```
