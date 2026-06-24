data "google_client_config" "current" {}

data "google_project" "current" {
  project_id = var.project_id
}

# Valida que el WIF provider existente existe. No se crea.
data "google_iam_workload_identity_pool_provider" "existing" {
  workload_identity_pool_id          = split("/", var.wif_provider)[3]
  workload_identity_pool_provider_id = split("/", var.wif_provider)[5]
}

# Valida que el Service Account existe.
data "google_service_account" "github_actions" {
  account_id = split("@", var.wif_sa_email)[0]
}
