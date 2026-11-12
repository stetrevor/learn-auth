variable "cloudflare_api_token" {
  type        = string
  description = "Cloudflare API token with Cloudflare Pages (Edit) and DNS (Edit) permissions"
  sensitive   = true
}

variable "cloudflare_account_id" {
  type        = string
  description = "Cloudflare Account ID (found on your Cloudflare dashboard overview page)"
}

variable "domain_name" {
  type        = string
  description = "Apex domain name"
  default     = "trevorops.dev"
}

variable "subdomain_prefix" {
  type        = string
  description = "Subdomain prefix for the frontend client"
  default     = "notes"
}

variable "project_name" {
  type        = string
  description = "Name identifier for the Pages project"
  default     = "trevorops-notes"
}
