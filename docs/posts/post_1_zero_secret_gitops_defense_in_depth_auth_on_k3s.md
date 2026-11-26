---
title: "Zero-Secret GitOps & Defense-in-Depth Auth on k3s: Flux CD, ESO, Traefik ForwardAuth, and Cerbos"
date: 2026-11-21
tags: ["kubernetes", "k3s", "gitops", "fluxcd", "security", "cerbos", "fastapi", "finops"]
description: "How I built a $35/month production-grade Kubernetes authentication platform using Flux CD, External Secrets Operator, Traefik ForwardAuth, and Cerbos—without storing a single secret in Git."
---

> **Try the Live Architecture in Under 60 Seconds:**  
> Visit **[notes.trevorops.dev](https://notes.trevorops.dev)** and click **One-Click Demo**—no account registration required. You can create, edit, and delete notes under a pre-seeded session while testing real-time Cerbos role-based access control on shared read-only notes.

---

## 1. The FinOps & Architecture Decision: Why k3s First?

When building a cloud-native portfolio platform, the default instinct is to reach straight for managed AWS EKS. On paper, EKS looks great on a resume—until you calculate the carrying cost of keeping a multi-AZ control plane, NAT gateways, and worker nodes running 24/7 for three months during a job search: roughly **$500** for a system that sits idle 95% of the day.

Instead, I split the platform into two deliberate stages:

1. **Always-On Production Baseline (~$35/month on ARM64 k3s):** A two-node CNCF-certified k3s cluster running on AWS Graviton (`arm64`) EC2 instances. Because k3s ships with an embedded `metrics-server` and supports upstream `ResourceQuota`, `LimitRange`, `HorizontalPodAutoscaler` (HPA), and `NetworkPolicy`, it enforces the exact same pod-level security and scheduling guardrails as EKS at a fraction of the cost.
2. **On-Demand Managed EKS Burst (~$5/day):** A separate Terraform stack (`clusters-eks/`) kept destroyed until needed for multi-AZ node autoscaling benchmarks (Karpenter), AWS Pod Identity validation, and live interview walkthroughs.

### End-to-End Request Flow

Every request to `notes.trevorops.dev` traverses two distinct security boundaries—**edge authentication** and **fine-grained resource authorization**:

```text
Browser (notes.trevorops.dev)
   │
   ▼
Traefik Ingress (TLS Termination)
   │
   ├──► /auth/*  ──► authn-service (FastAPI + SuperTokens SDK) ──► supertokens-core ──► PostgreSQL
   │
   └──► /notes/* ──► [Traefik ForwardAuth Middleware]
                         │  (Verifies session & injects X-User-Id / X-User-Roles)
                         ▼
                     note-service (FastAPI) ──► Cerbos PDP (gRPC/HTTP policy check) ──► PostgreSQL
```

---

## 2. Zero-Secret GitOps & Dev/Prod Parity

A core constraint for this repository (`learn-auth`) is **zero hardcoded secrets in Git**—not even encrypted blobs committed alongside manifests—while ensuring local development behaves identically to production.

### How Secrets Flow Without Touching Git

1. **AWS SSM Parameter Store** holds all runtime credentials (`POSTGRESQL_*`, `SUPERTOKENS_API_KEY`, `API_KEYS`, and `GHCR_TOKEN`).
2. **Terraform (`cluster-aws/flux.tf`)** provisions the ARM64 EC2 nodes with an IAM instance profile scoped to SSM and bootstraps **Flux CD** (`v2.10.0`) directly from `main`.
3. **Flux CD** reconciles Helm charts for **Traefik** and **External Secrets Operator (ESO)** first (`infra-controllers`), then applies `SecretStore` and `ExternalSecret` manifests (`infra-configs`), and finally deploys the application workloads (`learn-auth-app`).
4. **ESO** materializes `learn-auth-secret` directly in memory inside the `learn-auth` namespace and refreshes it hourly.

### Eliminating Drift Between OrbStack and k3s

Early on, local Docker Compose and Kubernetes referenced separate copies of Cerbos policy files, and local secret injection diverged from production. To enforce a single source of truth:

* **Canonical Cerbos Policies:** All policy definitions (`note.yaml`) live in a single root `policies/cerbos/` directory mounted by Docker Compose and packaged as a `ConfigMapGenerator` by `k8s/base/kustomization.yaml`.
* **Local Secret Parity:** `deploy/cloud-native/k8s/overlays/dev/kustomization.yaml` uses Kustomize's `secretGenerator` to construct `learn-auth-secret` with the exact same key schema that ESO pulls from AWS SSM in production.

---

## 3. Defense-in-Depth & Cluster Guardrails

Relying solely on application-level middleware leaves a cluster vulnerable to lateral movement and noisy-neighbor resource exhaustion. The `learn-auth` namespace enforces three layers of defense:

### Layer 1: Edge Authentication vs. Policy-Based Authorization
* **Traefik `ForwardAuth` + `authn-service`:** Before any request reaches `note-service`, Traefik forwards the session cookie/headers to `authn-service`. Once SuperTokens validates the session, `authn-service` returns identity headers (`X-User-Id`, `X-User-Roles`) that Traefik forwards upstream.
* **Cerbos Policy Decision Point (PDP):** `note-service` never hardcodes role conditionals (`if user.role == "admin"`). Instead, it queries the sidecar/cluster Cerbos service with the principal's attributes and the target note's owner metadata to evaluate `create`, `read`, `update`, and `delete` permissions declaratively.

### Layer 2: Default-Deny East-West `NetworkPolicy`
By default, Kubernetes allows every pod in a namespace to talk to every other pod. `k8s/base/network-policy.yaml` flips that posture to **default-deny ingress** across `learn-auth`, opening only three explicit communication paths:
* **Traefik Ingress** $\rightarrow$ `authn-service`, `note-service`, and frontend pods
* **`authn-service`** $\rightarrow$ `supertokens-core`
* **`note-service`** $\rightarrow$ `cerbos`

Any unpermitted pod attempting to reach internal services—such as probing `http://cerbos:3592/_cerbos/health` directly from an unauthorized pod—times out immediately.

### Layer 3: Resource Guardrails & HPA Readiness
Every deployment in `k8s/base/` defines explicit CPU and memory `requests` and `limits`, bounded by a namespace `ResourceQuota` and `LimitRange`. Both `authn-service` and `note-service` are backed by a `HorizontalPodAutoscaler` configured to scale from **1 to 4 replicas at 70% CPU utilization**.

*(Replace the block below with your exact output from `docs/artifacts/week2/03-guardrails-and-top.txt`)*

```text
$ kubectl top pods -n learn-auth
NAME                                CPU(cores)   MEMORY(bytes)
authn-service-66c67f4749-w9zr7      ...          ...
cerbos-64bc54c898-d7cmp             ...          ...
note-service-c58d54568-b7jwf        ...          ...
note-service-c58d54568-jgnbn        ...          ...
supertokens-core-7bfb9c4686-9gmbk   ...          ...
```

---

## 4. Three Real Debugging Post-Mortems

Building a multi-service GitOps platform surfaces subtle integration bugs that tutorials rarely show. Here are three issues encountered and resolved while hardening this deployment:

### Post-Mortem 1: `CreateContainerConfigError` After Fresh Infrastructure Provisioning
* **Symptom:** Immediately after provisioning the k3s cluster via Terraform, Flux reported `Ready: True` and ESO showed `SecretSynced: True` for `learn-auth-secret`, yet `note-service` and `supertokens-core` stalled in `CreateContainerConfigError`.
* **Root Cause:** `kubectl get pods -o jsonpath` revealed kubelet was failing with `couldn't find key POSTGRES_HOST in Secret learn-auth/learn-auth-secret`. While the FastAPI and SuperTokens containers expected `POSTGRES_*` environment variable names, the parameters stored in AWS SSM were named `POSTGRESQL_HOST`, `POSTGRESQL_PORT`, `POSTGRESQL_USER`, and `POSTGRESQL_PASSWORD`.
* **Fix:** Decoupled the container environment variable names (`name: POSTGRES_HOST`) from the underlying secret lookup keys (`secretKeyRef.key: POSTGRESQL_HOST`) in `k8s/base/note-service.yaml` and `k8s/base/supertokens.yaml`. Flux reconciled the commit within seconds and all five pods transitioned cleanly to `Running`.

### Post-Mortem 2: SuperTokens Python SDK Import & Attribute Mismatches in `ForwardAuth`
* **Symptom:** Validating sessions inside `authn-service` threw runtime attribute errors when inspecting a user's login methods during `ForwardAuth` header enrichment.
* **Root Cause:** Newer versions of `supertokens-python` restructured user objects so login provider metadata lives on nested `LoginMethod` entries rather than top-level `User` attributes.
* **Fix:** Updated the session inspection helper in `authn-service` to import `LoginMethod` explicitly and traverse the user's `login_methods` collection safely, adding unit coverage to prevent regressions across SDK upgrades.

### Post-Mortem 3: React Hook Ordering & Read-Only Badge Overlap in the Recruiter Demo UI
* **Symptom:** Adding the One-Click Demo login flow and Cerbos read-only indicators introduced a conditional hook execution bug in `NotesDashboard`, while long note titles collided with the `Read-Only` status badge on wide desktop viewports.
* **Root Cause:** An early-return guard ran before all `useEffect` / state hooks were declared, violating React's Rules of Hooks, and the note card header lacked flex-shrink constraints between the title container and the Cerbos permission badge.
* **Fix:** Hoisted all hook declarations above conditional render paths and restructured the note header layout with `min-w-0` / `shrink-0` flex boundaries so read-only badges remain pinned cleanly across mobile and desktop viewports.

![One-Click Demo Session on notes.trevorops.dev](./assets/05-demo-walkthrough.png)

---

## 5. What's Next: ARM64 CI/CD & `k6` Load-Testing HPA

With the baseline cluster hardened, zero-trust network policies enforced, and the One-Click Demo live at **[notes.trevorops.dev](https://notes.trevorops.dev)**, the next milestone shifts to **automated delivery and empirical capacity validation**:

1. **Automated ARM64 Image Pipeline:** Building multi-stage `linux/arm64` images in GitHub Actions, pushing to GHCR, and letting Flux `ImageUpdateAutomation` roll out new tags automatically.
2. **Observability & `k6` Load Testing:** Deploying lightweight metrics collection (`VictoriaMetrics` + `Grafana`) and running `k6` traffic spikes to validate that `authn-service` and `note-service` scale out from 1 to 4 replicas under load without dropping requests.

Explore the full infrastructure and Kubernetes manifests on GitHub: **[github.com/stetrevor/learn-auth](https://github.com/stetrevor/learn-auth)**.
