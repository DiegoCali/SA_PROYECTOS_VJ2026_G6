resource "google_container_cluster" "primary" {
  name                = "${var.name_prefix}-gke"
  location            = var.zone
  deletion_protection = false

  # VPC-native (alias IPs) requerido para que los Pods tengan IPs de la VPC.
  networking_mode = "VPC_NATIVE"

  network    = var.network_self_link
  subnetwork = var.subnet_gke_self_link

  ip_allocation_policy {
    cluster_secondary_range_name  = "gke-pods"
    services_secondary_range_name = "gke-services"
  }

  # Nodos con IP pública efímera (enable_private_nodes = false por default).
  # Requisito: ingress-nginx y otros charts oficiales descargan imágenes de
  # registry.k8s.io, que requiere egress directo a Internet desde los nodos.
  # db-vm sigue privada y sale a Internet a través del Cloud NAT de la subnet
  # compute (ver infra/terraform/network/nat.tf).
  #
  # El endpoint del API server sigue siendo público (enable_private_endpoint
  # queda en su default false), con authorized networks abierto a 0.0.0.0/0
  # (proyecto académico; la seguridad real viene de WIF + Service Account).

  # Authorized networks para el API server público.
  # Abierto a todo Internet (0.0.0.0/0) — proyecto académico.
  # La seguridad real viene de la autenticación (WIF + Service Account),
  # no de la restricción por red.
  master_authorized_networks_config {
    cidr_blocks {
      cidr_block   = "0.0.0.0/0"
      display_name = "public"
    }
  }

  workload_identity_config {
    workload_pool = "${var.project_id}.svc.id.goog"
  }

  release_channel {
    channel = "REGULAR"
  }

  master_auth {
    client_certificate_config {
      issue_client_certificate = false
    }
  }

  addons_config {
    http_load_balancing {
      disabled = false
    }
    horizontal_pod_autoscaling {
      disabled = false
    }
  }

  # initial_node_count es requerido por la API cuando los node pools se
  # administran por separado (google_container_node_pool). El pool real
  # se crea abajo; este valor solo satisface la API.
  initial_node_count = 1

  logging_config {
    enable_components = ["SYSTEM_COMPONENTS", "WORKLOADS"]
  }

  monitoring_config {
    enable_components = ["SYSTEM_COMPONENTS"]
    managed_prometheus {
      enabled = true
    }
  }
}

# Service account dedicada para los nodos.
resource "google_service_account" "gke_nodes" {
  account_id   = "${var.name_prefix}-gke-nodes"
  display_name = "SA para nodos GKE"
}

resource "google_project_iam_member" "gke_nodes_logging" {
  project = var.project_id
  role    = "roles/logging.logWriter"
  member  = "serviceAccount:${google_service_account.gke_nodes.email}"
}

resource "google_project_iam_member" "gke_nodes_monitoring" {
  project = var.project_id
  role    = "roles/monitoring.metricWriter"
  member  = "serviceAccount:${google_service_account.gke_nodes.email}"
}

resource "google_project_iam_member" "gke_nodes_registry" {
  project = var.project_id
  role    = "roles/artifactregistry.reader"
  member  = "serviceAccount:${google_service_account.gke_nodes.email}"
}

resource "google_container_node_pool" "microservices" {
  name       = "${var.name_prefix}-microservices-pool"
  location   = var.zone
  cluster    = google_container_cluster.primary.name
  node_count = 1

  autoscaling {
    min_node_count = 1
    max_node_count = 2
  }

  management {
    auto_repair  = true
    auto_upgrade = true
  }

  node_config {
    machine_type = "e2-standard-4"
    disk_size_gb = 50
    disk_type    = "pd-ssd"

    service_account = google_service_account.gke_nodes.email

    workload_metadata_config {
      mode = "GKE_METADATA"
    }

    oauth_scopes = [
      "https://www.googleapis.com/auth/cloud-platform",
    ]

    labels = {
      role = "microservices"
    }

    tags = ["gke-node", "gke-${var.name_prefix}"]
  }
}
