output "db_vm_private_ip" {
  value = google_compute_instance.db_vm.network_interface[0].network_ip
}

output "db_vm_name" {
  value = google_compute_instance.db_vm.name
}

output "db_vm_sa_email" {
  value = google_service_account.db_vm.email
}

output "db_vm_ssh_private_key" {
  value     = tls_private_key.db_vm.private_key_pem
  sensitive = true
}

output "bastion_public_ip" {
  value = google_compute_address.bastion_static.address
}

output "bastion_name" {
  value = google_compute_instance.bastion.name
}

output "ingress_static_ip" {
  value = google_compute_address.ingress_static.address
}
