variable "project_id" { type = string }
variable "region" { type = string }
variable "zone" { type = string }
variable "name_prefix" { type = string }
variable "backup_bucket_name" { type = string }

variable "subnet_compute_self_link" {
  type        = string
  description = "Self-link de la subred de compute (output de network/)"
}
