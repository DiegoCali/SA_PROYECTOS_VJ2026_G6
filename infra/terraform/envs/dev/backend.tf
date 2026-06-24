terraform {
  required_version = ">= 1.6.0"

  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 5.30"
    }
  }

  # Backend REMOTO: creado por envs/bootstrap. NO modificar sin migrar state.
  backend "gcs" {
    bucket = "quetxal-tfstate"
    prefix = "dev"
  }
}

provider "google" {
  project = var.project_id
  region  = var.region
  zone    = var.zone
}
