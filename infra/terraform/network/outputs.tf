output "vpc_id" {
  value = google_compute_network.main.id
}

output "vpc_name" {
  value = google_compute_network.main.name
}

output "subnet_gke_id" {
  value = google_compute_subnetwork.gke.id
}

output "subnet_gke_name" {
  value = google_compute_subnetwork.gke.name
}

output "subnet_gke_pods_range" {
  value = "gke-pods"
}

output "subnet_gke_services_range" {
  value = "gke-services"
}

output "subnet_compute_id" {
  value = google_compute_subnetwork.compute.id
}

output "subnet_compute_name" {
  value = google_compute_subnetwork.compute.name
}

output "subnet_compute_self_link" {
  value = google_compute_subnetwork.compute.self_link
}

output "network_self_link" {
  value = google_compute_network.main.self_link
}

output "subnet_gke_self_link" {
  value = google_compute_subnetwork.gke.self_link
}

output "router_self_link" {
  value = google_compute_router.main.self_link
}
