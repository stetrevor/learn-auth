# Load-Testing FastAPI on Kubernetes: Tuning CPU/Memory Guardrails & HPA on ARM64

*How I wired up zero-secret Grafana Cloud observability on `k3s`, fell into a FastAPI benchmarking trap, scaled pods under real `ForwardAuth` + Cerbos load, and replaced post-`terraform apply` guesswork with a single readiness command.*

---

## Introduction

In **Post #1**, I built a zero-secret GitOps pipeline on a lightweight ARM64 `k3s` cluster using Flux CD, External Secrets Operator (ESO), AWS SSM Parameter Store, Traefik `ForwardAuth`, SuperTokens, and Cerbos.

Deploying a microservices auth stack is only half the story. Without resource guardrails, metrics pipelines, and proven Horizontal Pod Autoscaler (HPA) behavior, a single traffic spike can OOM-kill your Python workers or throttle the entire node.

In this second installment, I cover:
1. **The "One Command" Readiness Gate:** How to verify the entire GitOps stack is live right after `terraform apply`.
2. **Zero-Secret Observability:** Deploying Grafana Cloud's Kubernetes Monitoring stack (`k8s-monitoring` + Grafana Alloy) via Flux and ESO, and capturing an idle baseline.
3. **The `/openapi.json` Load-Testing Trap:** Why firing 83,598 requests at FastAPI barely moved CPU off `2m`.
4. **Real End-to-End Load Testing with `k6`:** Triggering HPA scale-out across `authn-service` and `note-service`, and diagnosing the exact saturation point where HPA flips to `cpu: <unknown>/65%`.

---

## 1. One Command After `terraform apply` to Know the Whole Stack Is Ready

When you bootstrap an EC2 instance with Terraform and hand cluster state over to Flux CD, dozens of resources reconcile asynchronously: CRDs install, ESO syncs secrets from AWS SSM, Traefik provisions TLS certificates, Helm charts roll out, and FastAPI pods wait for database migrations.

Watching `kubectl get pods -A -w` until things "look green" doesn't scale. Because our Flux `Kustomization` chain (`infra-sources` → `infra-controllers` → `infra-configs` → `apps-prod`) enforces `dependsOn` health checks at every layer, **the entire stack's readiness rolls up into a single deterministic command**:

```bash
kubectl wait --for=condition=Ready kustomization/apps-prod -n flux-system --timeout=10m \
  && kubectl wait --for=condition=Available deployment --all -n learn-auth --timeout=5m \
  && kubectl get hpa,pods -n learn-auth
```

### Why This Works
1. **`kustomization/apps-prod` (`Ready=True`):** Flux refuses to mark `apps-prod` ready until every upstream infrastructure dependency (`cert-manager`, `external-secrets`, `traefik`, `grafana-cloud`) and every downstream manifest (`Deployments`, `Services`, `IngressRoutes`, `HorizontalPodAutoscalers`) has passed health checks.
2. **`deployment --all` (`Available=True`):** Confirms every container in `learn-auth` (`authn-service`, `note-service`, `cerbos`, `supertokens-core`) has passed its HTTP readiness probes and is actively receiving traffic.
3. **`kubectl get hpa,pods`:** Prints the final replica counts and live `metrics-server` CPU percentages (`cpu: 2%/65%`) in one clean snapshot.

---

## 2. Zero-Secret Observability & The Idle Baseline

To observe CPU, memory, and replica scaling without running a heavy self-hosted Prometheus/Grafana stack on our ARM64 node, I deployed Grafana Cloud's `k8s-monitoring` (`v4.6.1`) chart using the `small` Grafana Alloy preset.

Just like our application secrets, the Grafana Cloud ingestion token lives in AWS SSM Parameter Store (`/learn-auth/prod/GRAFANA_CLOUD_TOKEN`) and is synced into the `monitoring` namespace via an `ExternalSecret` (`SecretSynced`, `READY: True`) before Flux installs the `HelmRelease`.

### Resource Guardrails (`learn-auth` Namespace)

Kubernetes HPA calculates target CPU utilization strictly as a percentage of **`resources.requests.cpu`**. Every workload in `learn-auth` was configured with explicit requests and limits:

| Workload | Replicas (Idle) | CPU Request | CPU Limit | Memory Request | Memory Limit | HPA Target (`Min → Max`) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **`authn-service`** | 1 | `100m` | `500m` | `128Mi` | `500Mi` | `65%` (`1 → 3`) |
| **`note-service`** | 2 | `100m` | `500m` | `128Mi` | `500Mi` | `65%` (`2 → 3`) |
| **`cerbos`** | 1 | `100m` | `500m` | `96Mi` | `500Mi` | — |
| **`supertokens-core`** | 1 | `100m` | `500m` | `256Mi` | `500Mi` | — |

*(Bonus catch from Grafana's namespace optimization audit: Grafana flagged `5 / 6` containers with CPU/memory requests configured—immediately surfacing an un-tuned sidecar container missing explicit requests.)*

### Idle Baseline Metrics

Before running any load tests, I captured both a Grafana Cloud namespace snapshot and a `kubectl top pods` baseline:

* **Namespace CPU Usage:** `0.004 – 0.010` cores (`1m – 3m` per pod; HPA sitting at `cpu: 2%/65%`)
* **Namespace Memory Allocation:** `622 – 736 MiB` (`29Mi – 158Mi` per pod)

![Grafana Cloud Idle Baseline for learn-auth namespace](../artifacts/week3/grafana-idle-baseline.jpg)

---

## 3. The `/openapi.json` Load-Testing Trap

Before writing a complex authenticated load test, I wanted to see how much CPU raw HTTP throughput would consume. I pointed `k6` at our public health and schema endpoints (`/api/auth/openapi.json`, `/api/notes/openapi.json`, and `/_cerbos/health`) and ramped up to **100 virtual users (VUs)**.

The result? **`83,598` HTTP 200 responses** (`~309 req/s`)—and pod CPU barely moved from **`2m` to `3m`**.

Two architectural details explained the flat line:
1. **Frontend vs. Backend Subdomain Routing:** `https://notes.trevorops.dev` serves our Cloudflare Pages SPA, which returns `200 OK` (`index.html`) for unmatched `/api/*` paths at the CDN edge without touching the cluster.
2. **FastAPI's Cached OpenAPI Schema:** Even when hitting the backend directly, FastAPI generates `app.openapi_schema` once and caches the serialized JSON in memory. Serving static bytes in Uvicorn takes microseconds of CPU—nowhere near the `65m` threshold required to trigger HPA.

**Lesson learned:** Synthetic health-endpoint benchmarks measure reverse-proxy overhead, not application capacity. To test HPA realistically, `k6` has to exercise the real middleware chain.

---

## 4. Real End-to-End Load Testing with `k6`

To test the entire request path without flooding our Neon PostgreSQL database with thousands of write rows, I structured `k6` with a **`setup()` hook** that authenticates **once** via `POST /auth/demo`, extracts the SuperTokens `st-access-token` header, and fetches a valid note ID:

```javascript
import http from 'k6/http';
import { check, sleep } from 'k6';

const AUTHN_URL = __ENV.AUTHN_URL || 'https://authn-service.trevorops.dev';
const NOTES_URL = __ENV.NOTES_URL || 'https://note-service.trevorops.dev';

export const options = {
  stages: [
    { duration: '30s', target: 15 },  // Warm-up
    { duration: '1m',  target: 50 },  // Crosses 65% CPU target on 100m requests
    { duration: '2m',  target: 100 }, // Sustained peak to drive HPA scale-out
    { duration: '1m',  target: 0 },   // Ramp-down
  ],
  thresholds: {
    http_req_duration: ['p(95)<1000'],
    http_req_failed: ['rate<0.01'],
  },
  discardResponseBodies: true,
};

export function setup() {
  const loginRes = http.post(
    `${AUTHN_URL}/auth/demo`,
    JSON.stringify({}),
    { headers: { 'Content-Type': 'application/json' } }
  );

  const accessToken =
    loginRes.headers['st-access-token'] || loginRes.headers['St-Access-Token'];

  const listRes = http.get(`${NOTES_URL}/notes`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    responseType: 'text',
  });

  const body = JSON.parse(listRes.body);
  return { accessToken, noteId: body.notes[0].id };
}

export default function (data) {
  // Every GET traverses: Traefik ForwardAuth -> authn-service -> note-service -> Cerbos -> Neon
  const res = http.get(`${NOTES_URL}/notes/${data.noteId}`, {
    headers: { Authorization: `Bearer ${data.accessToken}` },
  });

  check(res, { 'get note 200': (r) => r.status === 200 });
  sleep(0.1);
}
```

Every single `GET /notes/{id}` request forced Traefik to call `authn-service` (`/auth/verify-session`) via `ForwardAuth`, forward `X-Authenticated-User-Id` to `note-service`, query PostgreSQL, and evaluate a Cerbos policy check.

---

## 5. Results: HPA Scale-Out & Single-Node Saturation Analysis

Alongside `k6`, a background Fish sampler recorded `kubectl get hpa,pods` and `kubectl top pods` every 15 seconds.

### HPA Scale-Out Timeline

| Timestamp (UTC) | `authn-service` CPU / Target | `authn-service` Replicas | `note-service` CPU / Target | `note-service` Replicas | Event |
| :--- | :---: | :---: | :---: | :---: | :--- |
| `08:49:07Z` | `2% / 65%` | `1` | `2% / 65%` | `2` | Idle baseline (`15 VU` warm-up starts) |
| `08:49:46Z` | `17% / 65%` | `1` | `13% / 65%` | `2` | Ramping toward `50 VUs` |
| `08:50:05Z` | `60% / 65%` | `1` | **`74% / 65%`** | `2` | `note-service` breaches `65%` threshold |
| `08:50:26Z` | **`118% / 65%`** | `1` | **`157% / 65%`** | **`3`** | `note-service` scales `2 → 3`; `authn-service` breaches `65%` |
| `08:50:46Z` | `<unknown> / 65%` | **`2`** | `<unknown> / 65%` | **`3`** | `authn-service` scales `1 → 2`; total namespace CPU requests double (`0.30 → 0.60` cores) |

In Grafana Cloud, the namespace CPU request and allocation lines stepped cleanly from **`0.300 cores` to `0.600 cores`** (and CPU limits from **`2.0 cores` to `3.0 cores`**) as the new pods scheduled onto the cluster:

![Grafana Cloud Peak Load and HPA Scale-Out](../artifacts/week4/grafana-peak-load.jpg)

### Latency & Saturation Findings (`k6-summary.json`)

* **Successful Requests (`1,431` / `83.1%`):** Maintained a **`249.8 ms` median** and **`883.3 ms` p95** latency across the full TLS + Traefik `ForwardAuth` + FastAPI + Cerbos + Neon chain.
* **Tail Timeouts (`292` / `16.9%`):** Once concurrency reached `100 VUs`, `292` requests hit `k6`'s 60-second timeout (`http_req_waiting` max `60,098 ms`).

### Why Did HPA Report `cpu: <unknown>/65%` Mid-Peak?

At `08:50:46Z`—right after scaling `note-service` to 3 replicas and `authn-service` to 2 replicas—both HPAs transitioned to `cpu: <unknown>/65%` for the remainder of the peak.

Diagnosing that behavior uncovered two critical Kubernetes autoscaling mechanics on single-node ARM64 clusters:

1. **Unready Pod Metric Blindness:** Kubernetes HPA requires valid CPU metrics for *every* pod matching the Deployment selector before computing an average. While newly scheduled Uvicorn/Python containers are starting up and waiting to pass readiness probes, `metrics-server` has no sample for them—causing HPA to report `<unknown>` and pause further scale-out decisions (`authn-service` paused at `2/3` replicas).
2. **Cold-Boot CPU Contention on a Single Node:** Booting two new Python/FastAPI processes simultaneously on the same ARM64 EC2 node where existing pods were already consuming `118%–157%` of their requested CPU starved the node's CPU budget. That contention slowed down new pod startup and delayed `metrics-server` scrapes, creating a queue spike at `100 VUs`.

---

## Key Takeaways & Next Tuning Steps

1. **Lower HPA Target Thresholds for Python Services (`65% → 50%`):** Because Python workers have a multi-second cold-start penalty compared to Go or Rust binaries, triggering scale-out earlier at `50%` gives new replicas time to pass readiness probes *before* existing pods saturate at `150%+`.
2. **Increase Initial `authn-service` Replicas (`minReplicas: 2`):** Since Traefik `ForwardAuth` puts `authn-service` on the critical path of *every* authenticated API call, starting at `2` replicas eliminates the single-pod bottleneck during sudden traffic bursts.
3. **Always Benchmark the Real Auth/Authz Path:** Caching layers (CDNs, OpenAPI schemas, health probes) hide real CPU costs. Authenticating once in `k6`'s `setup()` hook isolates application and policy-engine CPU without polluting your database.

---

*Next up in **Post #3**: Hardening the cluster with Pod Disruption Budgets (PDBs), NetworkPolicies, and Falco runtime security auditing.*