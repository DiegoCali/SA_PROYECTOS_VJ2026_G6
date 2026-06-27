resource "google_compute_firewall" "allow_ssh_db" {
  name    = "${var.name_prefix}-allow-ssh-db"
  network = google_compute_network.main.name

  allow {
    protocol = "tcp"
    ports    = ["22"]
  }

  source_ranges = ["0.0.0.0/0"]
  target_tags   = ["db-server"]

  description = "SSH público a db-vm (proyecto académico, sin bastion)"
}

resource "google_compute_firewall" "allow_gke_to_dbs" {
  name    = "${var.name_prefix}-allow-gke-to-dbs"
  network = google_compute_network.main.name

  allow {
    protocol = "tcp"
    ports    = ["5432", "5433", "5434", "5435", "5436", "5437", "5438"]
  }

  # Rango de pods de GKE (VPC-native / alias IPs).
  source_ranges = ["10.20.0.0/14"]
  target_tags   = ["db-server"]

  description = "PostgreSQL desde pods de GKE hacia db-vm"
}

resource "google_compute_firewall" "allow_health_checks" {
  name    = "${var.name_prefix}-allow-health-checks"
  network = google_compute_network.main.name

  allow {
    protocol = "tcp"
  }

  # Rangos de Google Load Balancer para health checks.
  source_ranges = ["35.191.0.0/16", "130.211.0.0/22"]
  target_tags   = ["gke-node"]

  description = "Google Cloud Load Balancer health checks hacia nodos GKE"
}
