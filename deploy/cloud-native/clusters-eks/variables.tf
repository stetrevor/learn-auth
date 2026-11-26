variable "aws_region" {
  type    = string
  default = "us-east-1"
}

variable "cluster_name" {
  type    = string
  default = "learn-auth-eks"
}

variable "kubernetes_version" {
  type    = string
  default = "1.33"
}

variable "domain_name" {
  type    = string
  default = "trevorops.dev"
}

variable "environment" {
  type        = string
  default     = "production"
  description = "Deployment profile: 'production' (multi-AZ HA) or 'portfolio' (single-NAT FinOps burst)"

  validation {
    condition     = contains(["production", "portfolio"], var.environment)
    error_message = "environment must be either 'production' or 'portfolio'."
  }
}

variable "github_owner" {
  type    = string
  default = "stetrevor"
}

variable "github_repo" {
  type    = string
  default = "learn-auth"
}

variable "ssm_cloudflare_token_path" {
  type    = string
  default = "/learn-auth/prod/CF_DNS_API_TOKEN"
}

variable "ssm_github_token_path" {
  type    = string
  default = "/learn-auth/prod/GITHUB_TOKEN"
}
