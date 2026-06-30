resource "google_compute_subnetwork" "gke" {
  name          = "${var.name_prefix}-subnet-gke"
  ip_cidr_range = "10.10.0.0/20"
  region        = var.region
  network       = google_compute_network.main.id

  secondary_ip_range {
    range_name    = "gke-pods"
    ip_cidr_range = "10.20.0.0/14"
  }

  secondary_ip_range {
    range_name    = "gke-services"
    ip_cidr_range = "10.24.0.0/20"
  }

  private_ip_google_access = true
}

resource "google_compute_subnetwork" "compute" {
  name          = "${var.name_prefix}-subnet-compute"
  ip_cidr_range = "10.30.0.0/24"
  region        = var.region
  network       = google_compute_network.main.id

  private_ip_google_access = true
}
