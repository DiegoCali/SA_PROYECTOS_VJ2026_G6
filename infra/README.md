# Infraestructura como Código — Quetxal TV

Este directorio contiene **toda** la infraestructura del proyecto declarada de forma declarativa:

- `terraform/`: Aprovisionamiento de red, cómputo, GKE, IAM, buckets.
- `ansible/`: Configuración de las VMs (Docker, bases de datos, addons del clúster).

## Principios de diseño

1. **Persistencia aislada del clúster.** Las bases de datos PostgreSQL de los microservicios NO corren dentro de Pods de Kubernetes. Viven en una VM externa (`db-vm`) administrada con Docker Compose por Ansible.
2. **Infraestructura como código.** Todo recurso de GCP (VPC, subredes, firewall, GKE, VMs, IAM, buckets) es declarativo y reproducible desde cero.
3. **Configuración automatizada.** Las VMs se aprovisionan exclusivamente con Playbooks de Ansible (sin configuración manual).
4. **Único punto de entrada.** El clúster GKE expone tráfico web únicamente mediante un recurso `Ingress` (NGINX Ingress Controller). Los microservicios no usan `LoadBalancer` ni `NodePort` por componente.
5. **Estado remoto.** El state de Terraform vive en un bucket de GCS para habilitar recuperación ante desastre y locking entre operadores.
6. **WIF existente.** El `Workload Identity Federation` y la `Service Account` para GitHub Actions ya existen; Terraform los **consume como variables de entrada**, no los crea.

## Topología

```
Internet
   │
   ▼
[Ingress NGINX en GKE]   ← único punto de entrada externo
   │
   ▼
[API Gateway] ──┬─► Auth / Catalog / Subscription / Rating
                 ├─► History / Notification / FX / Watch Party
                 └─► Redis (caché)
                              │
                              ▼ (rango privado 10.20.0.0/14)
                          [db-vm: 6× PostgreSQL]
                              │
                              ▼ (puerto 5432-5437, loopback)
                          [datos persistentes]
```

## Documentación

| Documento | Descripción |
|---|---|
| [`terraform/README.md`](terraform/README.md) | Marco teórico, arquitectura y guía paso a paso de Terraform (con huecos para capturas). |
| [`ansible/README.md`](ansible/README.md) | Marco teórico, estructura de roles y guía paso a paso de Ansible (con huecos para capturas). |
| [`../docs/infra/README.md`](../docs/infra/README.md) | Índice maestro de toda la documentación de infraestructura. |
| [`../docs/infra/disaster-recovery.md`](../docs/infra/disaster-recovery.md) | Procedimiento de recuperación si la PC del operador falla. |
| [`../docs/infra/secretos-para-github-actions.md`](../docs/infra/secretos-para-github-actions.md) | Tabla de secrets a configurar en GitHub Actions. |

## Orden de ejecución (TODO MANUAL desde tu PC)

Terraform y Ansible **no se ejecutan desde GitHub Actions**. Se corren localmente desde tu PC (la misma que actúa como self-hosted runner del workflow `ci.yml` de `develop`).

**Ver [`RUNBOOK.md`](RUNBOOK.md) para los comandos exactos** (bootstrap del tfstate, apply del entorno dev, generación de inventario, vault, playbooks, verificación, disaster recovery).

Resumen ultra-corto:

```bash
# 1. Bootstrap del tfstate (una sola vez).
cd infra/terraform/envs/bootstrap && terraform init && terraform apply

# 2. Aprovisionar el entorno dev.
cd ../dev && terraform init && terraform apply -var-file=../../tfvars/dev.tfvars

# 3. Configurar secrets de GitHub Actions.
./scripts/generate-github-secrets.sh

# 4. Generar inventario Ansible.
./infra/ansible/inventories/production/dynamic_inventory.sh

# 5. Configurar el vault y correr los playbooks.
ansible-vault encrypt infra/ansible/inventories/production/group_vars/all/vault.yml
ansible-playbook -i infra/ansible/inventories/production/hosts.ini \
  --vault-password-file /tmp/.vault_pass \
  infra/ansible/playbooks/site.yml
```
