terraform {
  required_version = ">= 1.6.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "~> 5"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.6"
    }
    ssh = {
      source  = "loafoe/ssh"
      version = "~> 2.7"
    }
    flux = {
      source  = "fluxcd/flux"
      version = "~> 1.10"
    }
  }
}
