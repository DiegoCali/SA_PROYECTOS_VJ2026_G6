# Documentación de Infraestructura

Índice maestro de toda la documentación relacionada con Terraform, Ansible y la topología GCP del proyecto.

## Tabla de contenidos

| Documento | Descripción |
|---|---|
| [`README.md`](README.md) | Este archivo. |
| [`../infra/terraform/README.md`](../infra/terraform/README.md) | Marco teórico + guía paso a paso de Terraform. |
| [`../infra/ansible/README.md`](../infra/ansible/README.md) | Marco teórico + guía paso a paso de Ansible. |
| [`disaster-recovery.md`](disaster-recovery.md) | Procedimiento para recuperar el state si la PC del operador falla. |
| [`secretos-para-github-actions.md`](secretos-para-github-actions.md) | Tabla de secrets a configurar en GitHub Actions. |
| [`capturas/`](capturas/) | Carpeta para las capturas de pantalla (las inserta el operador). |

## Capturas pendientes (las coloca el operador)

Los siguientes huecos están documentados en los READMEs de Terraform y Ansible. El operador debe tomar las capturas según las descripciones y colocarlas en `capturas/terraform/` y `capturas/ansible/`.

### Terraform (`capturas/terraform/`)
| Archivo | Descripción |
|---|---|
| `00-gcloud-auth.png` | Terminal con `gcloud auth application-default login`. |
| `01-bootstrap-tfstate.png` | `terraform apply` del bootstrap mostrando el bucket `quetxal-tfstate` creado. |
| `02-terraform-init-backend-gcs.png` | `terraform init` con backend GCS. |
| `03-terraform-plan.png` | `terraform plan` con el diff completo. |
| `04-terraform-apply.png` | `terraform apply` con todos los recursos creados. |
| `05-gcp-vpc.png` | Consola GCP → VPC. |
| `06-gcp-subnets.png` | Subredes con secondary ranges. |
| `07-gcp-firewall.png` | Reglas de firewall. |
| `08-gcp-nat.png` | Cloud NAT. |
| `09-gcp-gke.png` | Clúster GKE nuevo. |
| `10-gcp-vm-db.png` | db-vm en Compute Engine. |
| `11-gcp-vm-bastion.png` | bastion-vm en Compute Engine. |
| `12-gcp-buckets.png` | Buckets `quetxal-tfstate` y `quetxal-db-backups`. |
| `13-disaster-recovery-test.png` | `terraform plan` desde una segunda PC con "No changes". |

### Ansible (`capturas/ansible/`)
| Archivo | Descripción |
|---|---|
| `01-ansible-ping.png` | `ansible all -m ping` exitoso. |
| `02-bootstrap.png` | Log del `playbooks/bootstrap.yml`. |
| `03-db-stack-up.png` | Log del `playbooks/db-stack.yml` con los 6 contenedores. |
| `04-db-secure.png` | Log del `playbooks/db-secure.yml` con DDL y triggers. |
| `05-verify.png` | Log del `playbooks/verify.yml`. |
| `06-nginx-ingress.png` | Helm install de ingress-nginx. |
| `07-cert-manager.png` | Helm install de cert-manager. |
| `08-issuer-ready.png` | `kubectl get clusterissuer` con `letsencrypt-prod` Ready. |
