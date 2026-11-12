variable "project_name" {
  type        = string
  description = "Name of the Neon project"
  default     = "trevorops-notes"
}

variable "region_id" {
  type        = string
  description = "Region for Neon PostgreSQL instance"
  default     = "aws-us-east-1"
}

variable "pg_version" {
  type        = number
  description = "PostgreSQL major version"
  default     = 16
}

variable "neon_api_key" {
  type        = string
  description = "Neon API Key"
  sensitive   = true
}
