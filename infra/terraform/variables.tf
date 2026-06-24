variable "project_id" {
  type        = string
  description = "GCP project id"
  default     = "sa-proyecto-498704"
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
  type        = string
  default     = "quetxal"
  description = "Prefijo para nombres de recursos"
}

variable "operator_public_ip" {
  type        = string
  description = "IP pública del operador para reglas SSH (sin CIDR, se añade /32)"
  default     = ""
}

# WIF y SA existentes — Terraform los consume, no los crea.
variable "wif_provider" {
  type        = string
  description = "Nombre completo del WIF provider existente (projects/.../workloadIdentityProviders/...)"
}

variable "wif_sa_email" {
  type        = string
  description = "Email del Service Account existente para GitHub Actions"
}
