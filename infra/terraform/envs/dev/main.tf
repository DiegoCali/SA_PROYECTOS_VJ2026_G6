module "network" {
  source = "../../network"

  project_id         = var.project_id
  region             = var.region
  zone               = var.zone
  name_prefix        = var.name_prefix
  operator_public_ip = var.operator_public_ip
}

module "storage" {
  source = "../../storage"

  project_id  = var.project_id
  region      = var.region
  name_prefix = var.name_prefix
}

module "compute" {
  source = "../../compute"

  project_id         = var.project_id
  region             = var.region
  zone               = var.zone
  name_prefix        = var.name_prefix
  backup_bucket_name = module.storage.backup_bucket_name

  # Dependencias explícitas para orden de creación.
  depends_on = [module.network]
}

module "gke" {
  source = "../../gke"

  project_id  = var.project_id
  region      = var.region
  zone        = var.zone
  name_prefix = var.name_prefix

  operator_public_ip = var.operator_public_ip

  depends_on = [module.network]
}

# Outputs consolidados para usar en CI/CD o scripts.
output "tfstate_bucket_name" {
  value = "quetxal-tfstate"
}

output "vpc_id" {
  value = module.network.vpc_id
}

output "subnet_gke_id" {
  value = module.network.subnet_gke_id
}

output "subnet_compute_id" {
  value = module.network.subnet_compute_id
}

output "db_vm_private_ip" {
  value = module.compute.db_vm_private_ip
}

output "db_vm_name" {
  value = module.compute.db_vm_name
}

output "db_vm_sa_email" {
  value = module.compute.db_vm_sa_email
}

output "db_vm_ssh_private_key" {
  value     = module.compute.db_vm_ssh_private_key
  sensitive = true
}

output "bastion_public_ip" {
  value = module.compute.bastion_public_ip
}

output "db_password" {
  value     = module.compute.db_password
  sensitive = true
}

output "ingress_static_ip" {
  value = module.compute.ingress_static_ip
}

output "backup_bucket_name" {
  value = module.storage.backup_bucket_name
}

output "gke_cluster_name" {
  value = module.gke.gke_cluster_name
}

output "gke_endpoint" {
  value     = module.gke.gke_endpoint
  sensitive = true
}

output "gke_ca_cert" {
  value     = module.gke.gke_ca_cert
  sensitive = true
}

output "gke_location" {
  value = module.gke.gke_location
}
