resource "ssh_resource" "k3s_kubeconfig" {
  depends_on  = [aws_instance.k3s_agent]
  host        = aws_instance.k3s_server.public_ip
  user        = "ubuntu"
  private_key = file(pathexpand(var.ssh_private_key_path))
  timeout     = "5m"

  commands = [
    "until kubectl get nodes | grep -q 'Ready'; do sleep 5; done && sudo cat /etc/rancher/k3s/k3s.yaml"
  ]
}

locals {
  kubeconfig = yamldecode(ssh_resource.k3s_kubeconfig.result)
}

provider "flux" {
  kubernetes = {
    host                   = "https://${aws_instance.k3s_server.public_ip}:6443"
    cluster_ca_certificate = base64decode(local.kubeconfig.clusters[0].cluster["certificate-authority-data"])
    client_certificate     = base64decode(local.kubeconfig.users[0].user["client-certificate-data"])
    client_key             = base64decode(local.kubeconfig.users[0].user["client-key-data"])
  }

  git = {
    url = "https://github.com/${var.github_owner}/${var.github_repo}.git"
    http = {
      username = "git"
      password = data.aws_ssm_parameter.github_token.value
    }
  }
}

resource "flux_bootstrap_git" "this" {
  path                 = "deploy/cloud-native/gitops/apps"
  components_extra     = ["image-reflector-controller", "image-automation-controller"]
  delete_git_manifests = false
}
