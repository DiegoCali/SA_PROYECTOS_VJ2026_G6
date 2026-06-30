provider "google" {
  project = var.project_id
  region  = var.region
  zone    = var.zone
}

provider "random" {}

provider "tls" {}

provider "google" {
  alias   = "main"
  project = var.project_id
  region  = var.region
  zone    = var.zone
}

provider "random" {
  alias = "main"
}

provider "tls" {
  alias = "main"
}
