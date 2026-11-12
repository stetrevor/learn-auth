terraform {
  required_version = ">= 1.5.0"
  required_providers {
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "~> 5.0"
    }
  }
}

provider "cloudflare" {
  api_token = var.cloudflare_api_token
}

# Lookup zone ID dynamically from domain name
data "cloudflare_zone" "main" {
  filter = {
    name = var.domain_name
  }
}

# 1. Cloudflare Pages Project
resource "cloudflare_pages_project" "notes_client" {
  account_id        = var.cloudflare_account_id
  name              = var.project_name
  production_branch = "main"

  build_config = {
    build_command   = "npm run build"
    destination_dir = "dist"
    root_dir        = "frontend"
  }
}

# 2. Attach Custom Domain to Pages Project
resource "cloudflare_pages_domain" "custom_domain" {
  account_id   = var.cloudflare_account_id
  project_name = cloudflare_pages_project.notes_client.name
  name         = "${var.subdomain_prefix}.${var.domain_name}"
}

# 3. CNAME DNS Record (v5 cloudflare_dns_record)
resource "cloudflare_dns_record" "pages_cname" {
  zone_id = data.cloudflare_zone.main.zone_id
  name    = var.subdomain_prefix
  type    = "CNAME"
  content = "${cloudflare_pages_project.notes_client.name}.pages.dev"
  proxied = true
  ttl     = 1
}
