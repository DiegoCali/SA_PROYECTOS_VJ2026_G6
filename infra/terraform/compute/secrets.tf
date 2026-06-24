resource "random_password" "db" {
  length  = 24
  special = false
}

# Bucket para backups de PostgreSQL (creado en storage/, referenciado aquí).
variable "backup_bucket_name" {
  type        = string
  description = "Nombre del bucket de backups (output de storage/)"
}
