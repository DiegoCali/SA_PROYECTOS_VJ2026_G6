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

variable "operator_public_ip" {
  type        = string
  description = "IP pública del operador (obtener con: curl ifconfig.me)"
  default     = "2a09:bac5:6fec:10f::1b:290"
}

variable "wif_provider" {
  type        = string
  description = "Full resource name del WIF provider existente"
  default     = "projects/1050233476516/locations/global/workloadIdentityPools/github-pool/providers/github-provider"
}

variable "wif_sa_email" {
  type        = string
  description = "Email del Service Account existente para GitHub Actions"
  default     = "github-actions-deployer@sa-proyecto-498704.iam.gserviceaccount.com"
}
