# 1. High-Level System Architecture & Ingress

```mermaid
flowchart LR
    %% -------------------------------------------------------------
    %% 1. LEFTMOST COLUMN: Client & DNS
    %% -------------------------------------------------------------
    subgraph ClientLayer["Client & DNS"]
        direction TB
        Browser["User Browser / Client"]
        CF["Cloudflare DNS\n(*.trevorops.dev)"]
        Browser -->|"HTTPS (Port 443)"| CF
    end

    %% -------------------------------------------------------------
    %% 2. RIGHT COLUMN: AWS EC2 Host
    %% -------------------------------------------------------------
    subgraph AWS_EC2["AWS EC2 Host (Amazon Linux 2023)"]
        direction LR

        subgraph Ingress["Traefik v3 (Edge Router)"]
            direction TB
            T_WebSecure["Entrypoint :443\n(TLS Default & CertResolver)"]
            T_Web["Entrypoint :80\n(HTTP -> HTTPS Redirect)"]
            T_ACME["ACME DNS-01 Challenge\n(Cloudflare API Engine)"]
            T_File["Dynamic File Provider\n(/etc/traefik/dynamic)"]

            T_Web -->|"301 Redirect"| T_WebSecure
            T_File -.->|"Loads forwardauth.yml"| T_WebSecure
        end

        subgraph DockerNet["Docker Network: external"]
            subgraph AppTier["Application Services"]
                direction TB
                Client["learn-auth-client\n(Nginx :8080)\nlearn-auth.trevorops.dev"]
                Authn["authn-service\n(FastAPI :8000)\nauthn-service.trevorops.dev"]
                NoteSvc["note-service\n(FastAPI Distroless :8000)\nnote-service.trevorops.dev"]
            end

            STCore["supertokens-core\n(:3567)"]
            DB[(PostgreSQL\n:5432)]
        end

        subgraph Storage["Persistent Volumes"]
            direction TB
            VolSSL[("traefik_ssl\n(/data/acme.json)")]
            VolDB[("postgres_data")]
        end
    end

    %% -------------------------------------------------------------
    %% CROSS-BOUNDARY EDGES (Strictly Left-to-Right Flow)
    %% -------------------------------------------------------------
    CF -->|"A / CNAME Records"| T_WebSecure
    CF -.->|"Port 80"| T_Web
    CF -.->|"DNS-01 TXT Propagation"| T_ACME

    %% Ingress internal & persistent binds
    T_ACME --- VolSSL

    %% Ingress to App Services
    T_WebSecure -->|"Host: learn-auth.trevorops.dev"| Client
    T_WebSecure -->|"Host: authn-service.trevorops.dev"| Authn
    T_WebSecure -->|"Host: note-service.trevorops.dev\n(Protected via Middleware)"| NoteSvc

    %% Internal Communication & Persistence
    Authn -->|"TCP :3567"| STCore
    STCore -->|"Store Auth Records"| DB
    NoteSvc -->|"Query / Write Notes"| DB
    DB --- VolDB

    %% Styling
    style AppTier fill:#f8fafc,stroke:#cbd5e1,stroke-dasharray: 4 4
```

Diagram 2: Traefik ForwardAuth Interception Sequence

```mermaid
sequenceDiagram
    autonumber
    actor Client as Browser (React App)
    participant Traefik as Traefik v3 Proxy
    participant Authn as authn-service (:8000)
    participant STCore as supertokens-core (:3567)
    participant NoteSvc as note-service (:8000)
    participant DB as PostgreSQL

    Client->>Traefik: GET /notes<br/>(Cookie: sAccessToken, Domain: .trevorops.dev)
    Note over Traefik: Router matches note-service@docker<br/>Triggers middleware: authn-service-forward-auth@file

    %% Subrequest for verification
    critical ForwardAuth Subrequest
        Traefik->>Authn: GET /auth/verify-session<br/>(Forwarded Cookie headers)
        Authn->>STCore: Validate session token
        STCore-->>Authn: Session valid (userId: "usr_123")
        Authn-->>Traefik: HTTP 200 OK<br/>X-Authenticated-User-Id: usr_123
    option Session Invalid / Expired
        Authn-->>Traefik: HTTP 401 Unauthorized
        Traefik-->>Client: HTTP 401 Unauthorized (Dropped at proxy)
    end

    Note over Traefik: aliasHeadersStrategy=delete:<br/>Strips spoofed headers, injects verified X-Authenticated-User-Id
    
    %% Forward mutated request to target backend
    Traefik->>NoteSvc: GET /notes<br/>(Header: X-Authenticated-User-Id: usr_123)
    NoteSvc->>DB: SELECT * FROM notes WHERE user_id = 'usr_123'
    DB-->>NoteSvc: Row data
    NoteSvc-->>Traefik: HTTP 200 OK (JSON notes payload)
    Traefik-->>Client: HTTP 200 OK (JSON notes payload)
```

# Diagram 3: Cross-Subdomain Authentication & Session Lifecycle

```mermaid
sequenceDiagram
    autonumber
    actor User as User / Browser
    participant ClientUI as learn-auth-client<br/>(learn-auth.trevorops.dev)
    participant Authn as authn-service<br/>(authn-service.trevorops.dev)
    participant STCore as supertokens-core
    participant DB as PostgreSQL

    %% Initial Login Flow
    User->>ClientUI: Navigate to /auth (EmailPassword PreBuiltUI)
    User->>ClientUI: Submit email & password
    ClientUI->>Authn: POST /auth/signin<br/>(Origin: https://learn-auth.trevorops.dev)
    
    Authn->>STCore: Verify credentials & create session
    STCore->>DB: Read user hash & write session tokens
    DB-->>STCore: Success
    STCore-->>Authn: Session keys generated
    
    Authn-->>ClientUI: HTTP 200 OK<br/>Access-Control-Allow-Origin: https://learn-auth.trevorops.dev<br/>Access-Control-Allow-Credentials: true<br/>Set-Cookie: sAccessToken&#59; Domain=.trevorops.dev&#59; Path=/&#59; HttpOnly&#59; Secure&#59; SameSite=Lax

    %% Authenticated State
    Note over User,ClientUI: User redirected to / (NotesDashboard)
    ClientUI->>Authn: POST /auth/session/refresh<br/>(Background heartbeat check via SuperTokens SDK)
    Authn-->>ClientUI: HTTP 200 OK (Session active)
```
