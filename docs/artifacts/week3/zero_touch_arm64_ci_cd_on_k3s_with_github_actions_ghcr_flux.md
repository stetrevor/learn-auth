# Zero-Touch ARM64 CI/CD on k3s: GitHub Actions, Trivy, GHCR & Flux Image Automation

In [Post #1](#), I established a zero-secret GitOps foundation for `learn-auth` on a single-node ARM64 k3s cluster using Flux CD, External Secrets Operator (ESO), AWS SSM Parameter Store, Traefik, and Cerbos.

However, manual image tags (`:latest`) create a gap between pushing application code and seeing it live in the cluster. Mutable tags prevent deterministic rollbacks, hide which commit is actually running in production, and require manual restarts.

To close that loop—and prepare for multi-architecture parity when I benchmark on AWS EKS later—I built an end-to-end, zero-touch CI/CD pipeline:

```text
git push (main)
  ──▶ GitHub Actions: Kubeconform + Cerbos tests + Trivy scan
  ──▶ Buildx multi-arch push (linux/amd64, linux/arm64) to GHCR
  ──▶ Flux image-reflector-controller detects new timestamped tag
  ──▶ Flux image-automation-controller commits newTag to prod overlay ([skip ci])
  ──▶ Flux kustomize-controller reconciles & rolls out pods on k3s
```

---

## 1. Shift-Left Validation & Multi-Arch Builds in GitHub Actions

Before building or pushing any container image, `.github/workflows/ci.yaml` enforces three automated gates on every push and pull request to `main`:

1. **Manifest & Schema Validation (`kustomize` + `kubeconform`):** Renders both the `dev` and `prod` Kustomize overlays and validates every Kubernetes resource against strict schemas so malformed patches never reach the cluster.
2. **Authorization Policy Unit Tests (`cerbos compile`):** Compiles `policies/cerbos` and runs the policy test suite to catch authorization regressions before deployment.
3. **Pre-Push Vulnerability Scanning (`Trivy`):** Builds a local single-arch image first and scans both OS packages and Python dependencies, failing the build (`exit-code: "1"`) on any unfixed `HIGH` or `CRITICAL` CVEs.

### Why Deterministic Timestamp Tags Matter for Flux
A common pitfall when wiring CI to Flux `ImagePolicy` is tagging images solely with a short Git commit SHA (`type=sha`). Because Git SHAs are hexadecimal hashes rather than monotonically increasing values, Flux cannot determine which SHA is newer.

Using `docker/metadata-action`, I configured the pipeline to emit both `:latest` and a lexicographically sortable UTC timestamp tag (`main-YYYYMMDDHHmmss-<sha>`):

```yaml
- name: Extract Docker metadata
  id: meta
  uses: docker/metadata-action@v5
  with:
    images: ${{ env.REGISTRY }}/${{ env.IMAGE_PREFIX }}/${{ matrix.service }}
    tags: |
      type=sha,prefix=main-{{date 'YYYYMMDDHHmmss'}}-
      type=raw,value=latest,enable={{is_default_branch}}
```

Once Trivy passes, `docker/build-push-action` builds and pushes multi-architecture manifests (`platforms: linux/amd64,linux/arm64`) to GitHub Container Registry (`ghcr.io/stetrevor/learn-auth/<service>`), ensuring the same image digest runs natively on my ARM64 k3s node and any future `amd64` or Graviton EKS node group.

---

## 2. Pull-Based Image Automation with Flux CD

Rather than giving GitHub Actions `kubeconfig` credentials to push changes into my cluster, Flux runs inside the `flux-system` namespace and pulls updates on a 1-minute reconciliation loop:

* **`ImageRepository`:** Polls `ghcr.io/stetrevor/learn-auth/authn-service` and `note-service` every `1m` for new tags.
* **`ImagePolicy`:** Uses a regex capture group (`^main-(?P<ts>[0-9]{14})-[a-f0-9]+$`) to extract the 14-digit timestamp and numerically selects the highest value.
* **`ImageUpdateAutomation`:** Clones the repository, updates the tagged lines in `deploy/cloud-native/k8s/overlays/prod/kustomization.yaml` via setter comments, and pushes the commit back to `main`.

```yaml
images:
  - name: authn-service
    newName: ghcr.io/stetrevor/learn-auth/authn-service
    newTag: main-20261119083709-55bcdf3 # {"$imagepolicy": "flux-system:authn-service:tag"}
  - name: note-service
    newName: ghcr.io/stetrevor/learn-auth/note-service
    newTag: main-20261119083705-55bcdf3 # {"$imagepolicy": "flux-system:note-service:tag"}
```

### Preventing Infinite CI Loops Without Blind Spots
When `fluxcdbot` commits an updated `newTag` back to `main`, that push would normally re-trigger GitHub Actions. Instead of adding `paths-ignore: ["deploy/cloud-native/k8s/overlays/prod/**"]`—which would skip `kubeconform` validation when *I* manually edit production overlays—I configured Flux's commit template with `[skip ci]`:

```yaml
commit:
  author:
    email: fluxcdbot@users.noreply.github.com
    name: fluxcdbot
  messageTemplate: 'chore(gitops): update images [skip ci]'
```

GitHub Actions natively skips workflows on `[skip ci]` commits while still running full manifest validation whenever I modify `overlays/prod/` myself.

---

## 3. Debugging Note: Cross-Namespace Secrets & Kubernetes Garbage Collection

Because my GHCR packages are private, `image-reflector-controller` (running in `flux-system`) needs registry credentials to list tags—separate from the `ghcr-secret` used by `kubelet` to pull images in `learn-auth`.

While wiring this up, I ran into two practical Kubernetes behaviors worth documenting:

1. **`ownerReferences` Garbage Collection:** When I initially copied the existing `ghcr-secret` JSON from `learn-auth` into `flux-system`, Kubernetes immediately deleted the secret within seconds. Because the source secret was managed by External Secrets Operator, it carried `.metadata.ownerReferences` pointing to an `ExternalSecret` in `learn-auth` that did not exist in `flux-system`—causing the Kubernetes garbage collector to treat it as an orphan.
2. **Declarative Fix via ESO:** Rather than maintaining a manual copy, I added a second `ExternalSecret` targeting `flux-system` in `deploy/cloud-native/gitops/infrastructure/configs/external-secrets.yaml`, pulling `/learn-auth/prod/GHCR_TOKEN` from AWS SSM Parameter Store and templating the `.dockerconfigjson` payload identically across both namespaces.

---

## 4. Verification & Captured Rollout Artifacts

To verify the pipeline end to end, I pushed commit `55bcdf3` to `main` and captured the execution proofs in `docs/artifacts/week3/`:

* **CI Pipeline (`docs/artifacts/week3/ghcr-build-run.jpg`):** Workflow run `#35` (`CI — Validate, Scan & Build`) completed in `3m 11s`, passing Kustomize/Cerbos validation, Trivy scanning, and multi-arch pushes for both services.
* **Automated GitOps Commits (`docs/artifacts/week3/flux-automation.txt`):** `image-reflector-controller` scanned 19 tags for `authn-service` and 18 tags for `note-service`, resolved `main-20261119083709-55bcdf3` and `main-20261119083705-55bcdf3`, and `fluxcdbot` automatically committed the updated overlay (`a970cf4` and `2e8579a`) with `[skip ci]`.
* **Live Cluster Rollout (`docs/artifacts/week3/rollout-verify.txt`):** Confirming the exact immutable tags running in `learn-auth`:

```text
authn-service-65c45dd6f4-7qm7c     ghcr.io/stetrevor/learn-auth/authn-service:main-20261119083709-55bcdf3
cerbos-64bc54c898-d7cmp            ghcr.io/cerbos/cerbos:latest
note-service-8845fff6f-6dmw6       ghcr.io/stetrevor/learn-auth/note-service:main-20261119083705-55bcdf3
note-service-8845fff6f-c7sv7       ghcr.io/stetrevor/learn-auth/note-service:main-20261119083705-55bcdf3
supertokens-core-7bfb9c4686-9gmbk  registry.supertokens.io/supertokens/supertokens-postgresql:latest
```

---

## Next Steps

With immutable, multi-arch builds rolling out automatically on every merge to `main`, the next step in the roadmap is deploying lightweight observability (`VictoriaMetrics` + `Grafana` or `OTel` → Grafana Cloud) to capture an idle resource baseline before running `k6` load tests against `authn-service` and `note-service` to verify HPA scale-out behavior.