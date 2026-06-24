resource "google_compute_firewall" "allow_ssh_bastion" {
  name    = "${var.name_prefix}-allow-ssh-bastion"
  network = google_compute_network.main.name

  allow {
    protocol = "tcp"
    ports    = ["22"]
  }

  source_ranges = ["0.0.0.0/0"]
  target_tags   = ["bastion"]

  description = "SSH al bastion desde cualquier IP (proyecto académico)"
}

resource "google_compute_firewall" "allow_gke_to_dbs" {
  name    = "${var.name_prefix}-allow-gke-to-dbs"
  network = google_compute_network.main.name

  allow {
    protocol = "tcp"
    ports    = ["5432", "5433", "5434", "5435", "5436", "5437"]
  }

  # Rango de pods de GKE (VPC-native / alias IPs).
  source_ranges = ["10.20.0.0/14"]
  target_tags   = ["db-server"]

  description = "PostgreSQL desde pods de GKE hacia db-vm"
}

resource "google_compute_firewall" "allow_intra_vpc_ssh" {
  name    = "${var.name_prefix}-allow-intra-vpc-ssh"
  network = google_compute_network.main.name

  allow {
    protocol = "tcp"
    ports    = ["22"]
  }

  source_ranges = ["10.30.0.0/24", "10.10.0.0/20"]
  target_tags   = ["db-server"]

  description = "SSH intra-VPC a db-vm (desde bastion y subred GKE)"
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
