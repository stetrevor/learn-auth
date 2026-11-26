terraform {
  required_version = ">= 1.11.0"

  backend "s3" {
    bucket       = "trevorops-tfstate-564580819447-us-east-1"
    key          = "learn-auth/clusters-eks/terraform.tfstate"
    region       = "us-east-1"
    encrypt      = true
    use_lockfile = true
  }

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "~> 5"
    }
    flux = {
      source  = "fluxcd/flux"
      version = "~> 1.10"
    }
    helm = {
      source  = "hashicorp/helm"
      version = "~> 3.0"
    }
    kubernetes = {
      source  = "hashicorp/kubernetes"
      version = "~> 2.35"
    }
  }
}

provider "aws" {
  region  = var.aws_region
  profile = "learn-auth"

  default_tags {
    tags = {
      Project   = "learn-auth"
      ManagedBy = "terraform"
    }
  }
}

provider "cloudflare" {
  api_token = data.aws_ssm_parameter.cloudflare_token.value
}

provider "kubernetes" {
  host                   = module.eks.cluster_endpoint
  cluster_ca_certificate = base64decode(module.eks.cluster_certificate_authority_data)

  exec {
    api_version = "client.authentication.k8s.io/v1beta1"
    command     = "aws"
    args        = ["eks", "get-token", "--cluster-name", module.eks.cluster_name, "--region", var.aws_region, "--profile", "learn-auth"]
  }
}

provider "helm" {
  kubernetes = {
    host                   = module.eks.cluster_endpoint
    cluster_ca_certificate = base64decode(module.eks.cluster_certificate_authority_data)

    exec = {
      api_version = "client.authentication.k8s.io/v1beta1"
      command     = "aws"
      args        = ["eks", "get-token", "--cluster-name", module.eks.cluster_name, "--region", var.aws_region, "--profile", "learn-auth"]
    }
  }
}

provider "flux" {
  kubernetes = {
    host                   = module.eks.cluster_endpoint
    cluster_ca_certificate = base64decode(module.eks.cluster_certificate_authority_data)

    exec = {
      api_version = "client.authentication.k8s.io/v1beta1"
      command     = "aws"
      args        = ["eks", "get-token", "--cluster-name", module.eks.cluster_name, "--region", var.aws_region, "--profile", "learn-auth"]
    }
  }

  git = {
    url = "https://github.com/${var.github_owner}/${var.github_repo}.git"
    http = {
      username = "git"
      password = data.aws_ssm_parameter.github_token.value
    }
  }
}
