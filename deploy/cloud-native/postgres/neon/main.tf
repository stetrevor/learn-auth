# 1. Project Creation
resource "neon_project" "learn_auth" {
  name                      = var.project_name
  region_id                 = var.region_id
  pg_version                = var.pg_version
  history_retention_seconds = 21600 # 6 hours (Neon Free Plan maximum)
}

# 2. Dedicated Application Role (generates a secure password)
resource "neon_role" "app_user" {
  project_id = neon_project.learn_auth.id
  branch_id  = neon_project.learn_auth.default_branch_id
  name       = "app_user"
}

# 3. Note Service Database
resource "neon_database" "notes_db" {
  project_id = neon_project.learn_auth.id
  branch_id  = neon_project.learn_auth.default_branch_id
  name       = "notes"
  owner_name = neon_role.app_user.name
}

# 4. SuperTokens Core Database
resource "neon_database" "supertokens_db" {
  project_id = neon_project.learn_auth.id
  branch_id  = neon_project.learn_auth.default_branch_id
  name       = "supertokens"
  owner_name = neon_role.app_user.name
}
