resource "flux_bootstrap_git" "this" {
  path                 = "deploy/cloud-native/clusters-eks/manifests"
  components_extra     = ["image-reflector-controller", "image-automation-controller"]
  delete_git_manifests = false

  depends_on = [
    helm_release.karpenter,
    helm_release.aws_load_balancer_controller,
  ]
}
