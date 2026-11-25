terraform {
  required_version = ">= 1.11.0"

  backend "s3" {
    bucket       = "trevorops-tfstate-564580819447-us-east-1"
    key          = "learn-auth/cluster-k3s/terraform.tfstate"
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

data "aws_ssm_parameter" "cloudflare_token" {
  name            = var.ssm_cloudflare_token_path
  with_decryption = true
}

data "aws_ssm_parameter" "github_token" {
  name            = var.ssm_github_token_path
  with_decryption = true
}

provider "cloudflare" {
  api_token = data.aws_ssm_parameter.cloudflare_token.value
}
