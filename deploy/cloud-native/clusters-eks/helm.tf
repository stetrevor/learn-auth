resource "helm_release" "karpenter" {
  name       = "karpenter"
  repository = "oci://public.ecr.aws/karpenter"
  chart      = "karpenter"
  namespace  = "kube-system"

  set = [
    { name = "settings.clusterName", value = module.eks.cluster_name },
    { name = "settings.interruptionQueue", value = module.karpenter.queue_name },
    { name = "controller.resources.requests.cpu", value = "250m" },
    { name = "controller.resources.requests.memory", value = "512Mi" },
  ]

  depends_on = [module.eks, module.karpenter]
}

resource "helm_release" "aws_load_balancer_controller" {
  name       = "aws-load-balancer-controller"
  repository = "https://aws.github.io/eks-charts"
  chart      = "aws-load-balancer-controller"
  namespace  = "kube-system"

  timeout                    = 600
  disable_openapi_validation = true

  set = [
    { name = "clusterName", value = module.eks.cluster_name },
    { name = "vpcId", value = module.vpc.vpc_id },
    { name = "replicaCount", value = tostring(local.cfg.alb_controller_replicas) },
  ]

  depends_on = [module.eks, aws_eks_pod_identity_association.alb_controller]
}
