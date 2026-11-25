terraform {
  required_version = ">= 1.11.0"

  backend "s3" {
    bucket       = "trevorops-tfstate-564580819447-us-east-1"
    key          = "learn-auth/cluster-eks/terraform.tfstate"
    region       = "us-east-1"
    encrypt      = true
    use_lockfile = true
  }

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }
}

provider "aws" {
  region = "us-east-1"
}
