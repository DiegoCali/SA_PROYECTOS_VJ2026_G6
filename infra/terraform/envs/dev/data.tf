data "google_client_config" "current" {}

data "google_iam_workload_identity_pool_provider" "existing" {
  workload_identity_pool_id          = split("/", var.wif_provider)[3]
  workload_identity_pool_provider_id = split("/", var.wif_provider)[5]
}

data "google_service_account" "github_actions" {
  account_id = split("@", var.wif_sa_email)[0]
}
