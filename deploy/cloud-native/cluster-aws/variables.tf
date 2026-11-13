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
