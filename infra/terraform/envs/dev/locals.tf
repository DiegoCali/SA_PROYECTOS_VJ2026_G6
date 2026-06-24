locals {
  common_labels = {
    project     = "quetxal-tv"
    environment = "dev"
    managed-by  = "terraform"
  }

  operator_ip_cidr = var.operator_public_ip != "" ? "${var.operator_public_ip}/32" : "0.0.0.0/0"
}
