resource "flux_bootstrap_git" "this" {
  path                 = "deploy/cloud-native/clusters-eks/manifests"
  components_extra     = ["image-reflector-controller", "image-automation-controller"]
  delete_git_manifests = false

  depends_on = [
    helm_release.karpenter,
    helm_release.aws_load_balancer_controller,
  ]
}

resource "terraform_data" "eks_graceful_cleanup" {
  input = {
    cluster_name = module.eks.cluster_name
  }

  provisioner "local-exec" {
    when    = destroy
    command = <<-EOT
      set -e
      echo "=== Suspending Flux Kustomizations ==="
      for ks in $(kubectl get kustomizations.kustomize.toolkit.fluxcd.io -n flux-system -o jsonpath='{.items[*].metadata.name}' 2>/dev/null); do
        kubectl patch kustomization "$ks" -n flux-system --type merge -p '{"spec":{"suspend":true}}' || true
      done

      echo "=== Deleting Traefik Service to release AWS NLB ==="
      kubectl delete svc traefik -n traefik --ignore-not-found --wait=true --timeout=120s || true

      echo "=== Deleting Karpenter NodePool and NodeClaims to terminate EC2 workers ==="
      kubectl delete nodepool default --ignore-not-found || true
      kubectl delete nodeclaims --all --ignore-not-found --wait=true --timeout=180s || true

      echo "=== Waiting for AWS ENIs to finish detaching ==="
      sleep 15
    EOT
  }

  depends_on = [
    flux_bootstrap_git.this,
  ]
}
