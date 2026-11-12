# FastAPI Note Service (Direct connection via asyncpg)
output "note_service_db_url" {
  description = "Direct asyncpg connection string for note-service"
  value       = "postgresql+asyncpg://${neon_role.app_user.name}:${neon_role.app_user.password}@${neon_project.learn_auth.database_host}/${neon_database.notes_db.name}?sslmode=require"
  sensitive   = true
}

# SuperTokens Core (Direct connection via standard postgres driver)
output "supertokens_db_url" {
  description = "Direct PostgreSQL connection URI for SuperTokens core"
  value       = "postgresql://${neon_role.app_user.name}:${neon_role.app_user.password}@${neon_project.learn_auth.database_host}/${neon_database.supertokens_db.name}?sslmode=require"
  sensitive   = true
}

output "database_host" {
  description = "Host endpoint for direct connections"
  value       = neon_project.learn_auth.database_host
}
