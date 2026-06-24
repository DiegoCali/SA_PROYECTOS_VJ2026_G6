variable "project_id" { type = string }
variable "region" { type = string }
variable "zone" { type = string }
variable "name_prefix" { type = string }
variable "operator_public_ip" { type = string }

variable "network_self_link" {
  type        = string
  description = "Self-link de la VPC (output de network/)"
}

variable "subnet_gke_self_link" {
  type        = string
  description = "Self-link de la subred GKE (output de network/)"
}
