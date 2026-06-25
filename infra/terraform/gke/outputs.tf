output "gke_cluster_name" {
  value = google_container_cluster.primary.name
}

output "gke_endpoint" {
  value     = google_container_cluster.primary.endpoint
  sensitive = true
}

output "gke_ca_cert" {
  value     = google_container_cluster.primary.master_auth[0].cluster_ca_certificate
  sensitive = true
}

output "gke_location" {
  value = google_container_cluster.primary.location
}

output "gke_service_account_email" {
  value = google_service_account.gke_nodes.email
}
