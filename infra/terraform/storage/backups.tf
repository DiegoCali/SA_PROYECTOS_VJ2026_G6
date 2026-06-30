resource "google_storage_bucket" "backups" {
  name          = "${var.name_prefix}-db-backups"
  location      = var.region
  force_destroy = false

  uniform_bucket_level_access = true

  versioning {
    enabled = true
  }

  lifecycle_rule {
    condition {
      age = 30
    }
    action {
      type = "Delete"
    }
  }
}

output "backup_bucket_name" {
  value = google_storage_bucket.backups.name
}

output "backup_bucket_url" {
  value = google_storage_bucket.backups.url
}
