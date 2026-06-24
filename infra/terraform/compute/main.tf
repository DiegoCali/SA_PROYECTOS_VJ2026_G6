resource "tls_private_key" "db_vm" {
  algorithm = "RSA"
  rsa_bits  = 4096
}

resource "google_compute_address" "bastion_static" {
  name         = "${var.name_prefix}-bastion-ip"
  region       = var.region
  address_type = "EXTERNAL"
}

resource "google_compute_address" "ingress_static" {
  name         = "${var.name_prefix}-ingress-ip"
  region       = var.region
  address_type = "EXTERNAL"
}

resource "google_service_account" "db_vm" {
  account_id   = "${var.name_prefix}-db-vm-sa"
  display_name = "SA para db-vm (PostgreSQL stack + backups)"
}

resource "google_compute_instance" "db_vm" {
  name         = "${var.name_prefix}-db-vm"
  machine_type = "e2-medium"
  zone         = var.zone

  tags = ["db-server", "ssh"]

  boot_disk {
    initialize_params {
      image = "debian-cloud/debian-12"
      size  = 50
      type  = "pd-ssd"
    }
  }

  network_interface {
    subnetwork = google_compute_subnetwork.compute.self_link

    # Sin IP pública; sale a internet por Cloud NAT.
    access_config {}
  }

  metadata = {
    ssh-keys = "ansible:${tls_private_key.db_vm.public_key_openssh}"
  }

  service_account {
    email  = google_service_account.db_vm.email
    scopes = ["https://www.googleapis.com/auth/cloud-platform"]
  }

  shielded_instance_config {
    enable_secure_boot          = true
    enable_vtpm                 = true
    enable_integrity_monitoring = true
  }

  depends_on = [google_compute_router_nat.main]
}

resource "google_compute_instance" "bastion" {
  name         = "${var.name_prefix}-bastion"
  machine_type = "e2-micro"
  zone         = var.zone

  tags = ["bastion", "ssh"]

  boot_disk {
    initialize_params {
      image = "debian-cloud/debian-12"
      size  = 20
      type  = "pd-standard"
    }
  }

  network_interface {
    subnetwork = google_compute_subnetwork.compute.self_link

    access_config {
      nat_ip = google_compute_address.bastion_static.address
    }
  }

  metadata = {
    ssh-keys = "ansible:${tls_private_key.db_vm.public_key_openssh}"
  }

  shielded_instance_config {
    enable_secure_boot          = true
    enable_vtpm                 = true
    enable_integrity_monitoring = true
  }
}

# Permiso para que la db-vm suba backups al bucket.
resource "google_storage_bucket_iam_member" "db_vm_backup_writer" {
  bucket = var.backup_bucket_name
  role   = "roles/storage.objectAdmin"
  member = "serviceAccount:${google_service_account.db_vm.email}"
}
