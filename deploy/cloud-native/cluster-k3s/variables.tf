variable "aws_region" {
  type        = string
  default     = "us-east-1"
  description = "AWS region (us-east-1 sits next to Neon aws-us-east-1)"
}

variable "instance_type" {
  type        = string
  default     = "t4g.small"
  description = "ARM64 Graviton instance type (2 vCPU / 2 GiB RAM)"
}

variable "ssh_public_key_path" {
  type        = string
  default     = "~/.ssh/id_ed25519.pub"
  description = "Local path to your SSH public key"
}

variable "cloudflare_api_token" {
  type        = string
  sensitive   = true
  description = "Cloudflare API token with Zone:DNS:Edit permissions"
}

variable "domain_name" {
  type        = string
  default     = "trevorops.dev"
  description = "Root Cloudflare DNS zone"
}

variable "ssh_private_key_path" {
  type        = string
  default     = "~/.ssh/id_ed25519"
  description = "Local path to your SSH private key matching ssh_public_key_path"
}

variable "github_owner" {
  type        = string
  default     = "stetrevor"
  description = "GitHub username or organization"
}

variable "github_repo" {
  type        = string
  default     = "learn-auth"
  description = "GitHub repository name"
}

variable "github_token" {
  type        = string
  sensitive   = true
  description = "GitHub PAT with repo write access for Flux bootstrap"
}
