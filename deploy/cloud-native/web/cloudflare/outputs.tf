output "pages_dev_url" {
  description = "Default Cloudflare Pages dev URL"
  value       = "https://${cloudflare_pages_project.notes_client.name}.pages.dev"
}

output "custom_domain_url" {
  description = "Live custom domain URL"
  value       = "https://${var.subdomain_prefix}.${var.domain_name}"
}
