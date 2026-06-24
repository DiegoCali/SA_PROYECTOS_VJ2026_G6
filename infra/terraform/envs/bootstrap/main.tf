terraform {
  required_version = ">= 1.6.0"

  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 5.30"
    }
  }

  # Backend LOCAL: el bucket aún no existe; se crea con este apply.
  backend "local" {
    path = "terraform.tfstate"
  }
}

provider "google" {
  project = var.project_id
  region  = var.region
  zone    = var.zone
}

variable "project_id" {
  type    = string
  default = "sa-proyecto-498704"
}

variable "region" {
  type    = string
  default = "us-central1"
}

variable "zone" {
  type    = string
  default = "us-central1-a"
}

variable "name_prefix" {
  type    = string
  default = "quetxal"
}

resource "google_storage_bucket" "tfstate" {
  name          = "${var.name_prefix}-tfstate"
  location      = var.region
  force_destroy = false

  uniform_bucket_level_access = true

  versioning {
    enabled = true
  }

  # Locking: un objeto GCS previene operaciones concurrentes.
  lifecycle_rule {
    condition {
      age = 90
    }
    action {
      type = "Delete"
    }
  }
}

output "tfstate_bucket_name" {
  value = google_storage_bucket.tfstate.name
}

output "tfstate_bucket_url" {
  value = google_storage_bucket.tfstate.url
}
