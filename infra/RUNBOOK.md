# Runbook — Terraform + Ansible (operación manual)

Esta guía documenta **todos los comandos que el operador corre localmente** desde su PC (la misma que actúa como self-hosted runner del workflow `ci.yml` de `develop`).

Nada de esto se ejecuta desde GitHub Actions. La única excepción es el job de **backup vía SSH a la db-vm** dentro de `cd-release.yml`, que sí corre en CI como parte del pipeline de release.

---

## Tabla de contenidos

1. [Prerrequisitos](#prerrequisitos)
2. [Terraform: fase 0 (bootstrap, una sola vez)](#terraform-fase-0-bootstrap-una-sola-vez)
3. [Terraform: aplicar el entorno dev](#terraform-aplicar-el-entorno-dev)
4. [Obtener outputs de Terraform](#obtener-outputs-de-terraform)
5. [Configurar los secrets de GitHub Actions](#configurar-los-secrets-de-github-actions)
6. [Ansible: prerrequisitos](#ansible-prerrequisitos)
7. [Ansible: generar inventario dinámico](#ansible-generar-inventario-dinámico)
8. [Ansible: crear el vault](#ansible-crear-el-vault)
9. [Ansible: correr los playbooks](#ansible-correr-los-playbooks)
10. [Verificación final](#verificación-final)
11. [Disaster recovery](#disaster-recovery)

---

## Prerrequisitos

| Herramienta | Instalación | Notas |
|---|---|---|
| `gcloud` | https://cloud.google.com/sdk/docs/install | autenticado con tu cuenta del equipo |
| `terraform` | https://developer.hashicorp.com/terraform/install | ≥ 1.6 |
| `ansible` | `sudo apt install -y ansible` | ≥ 9.0 |
| `helm` | https://helm.sh/docs/intro/install/ | ≥ 3.14 |
| `kubectl` | https://kubernetes.io/docs/tasks/tools/ | ≥ 1.28 |
| `gh` | https://cli.github.com/ | autenticado con `gh auth login` |
| Colecciones Ansible | `ansible-galaxy collection install -r infra/ansible/requirements.yml` | ejecutar una vez |

Autenticación inicial a GCP (una sola vez por sesión):

```bash
gcloud auth application-default login
gcloud config set project sa-proyecto-498704
```

---

## Terraform: fase 0 (bootstrap, una sola vez)

Esta fase crea el bucket `gs://quetxal-tfstate` donde vivirá el remote state de los demás entornos. Se ejecuta **una única vez** por proyecto GCP.

```bash
# Copiar el tfvars de ejemplo.
cp infra/terraform/tfvars/bootstrap.tfvars.example infra/terraform/tfvars/bootstrap.tfvars
# Editar si quieres cambiar name_prefix, region, etc.

# Inicializar (backend LOCAL porque el bucket aún no existe) y aplicar.
cd infra/terraform/envs/bootstrap
terraform init
terraform apply
cd ../../..
```

> ⚠️ **No destruir este stack a menos que quieras perder el state remoto.** El bucket `quetxal-tfstate` es la fuente de verdad para todos los `apply` futuros.

Verificación:

```bash
gcloud storage buckets list --project sa-proyecto-498704 | grep tfstate
# Esperado: gs://quetxal-tfstate
```

---

## Terraform: aplicar el entorno dev

```bash
# 1. Crear el tfvars del entorno (reemplaza con tus valores reales).
cp infra/terraform/tfvars/dev.tfvars.example infra/terraform/tfvars/dev.tfvars
# Editar dev.tfvars y rellenar al menos:
#   operator_public_ip = "<tu IP actual>"   (curl ifconfig.me)
#   wif_provider       = "<full resource name del WIF existente>"
#   wif_sa_email       = "<email del SA existente para GH Actions>"

# 2. Inicializar Terraform apuntando al bucket remoto.
cd infra/terraform/envs/dev
terraform init
# Si vienes de un apply anterior con state local, Terraform preguntará
# si quieres migrar el state a GCS. Responder "yes".

# 3. Plan y apply.
terraform plan  -var-file=../../tfvars/dev.tfvars
terraform apply -var-file=../../tfvars/dev.tfvars

# 4. (Opcional) Guardar la SSH key y el password en archivos locales.
cd ../../..
terraform -chdir=infra/terraform/envs/dev output -raw db_vm_ssh_private_key > ~/.ssh/quetxal_gcp
chmod 600 ~/.ssh/quetxal_gcp
```

> 📌 Los WIF provider y Service Account ya existen en GCP. Terraform los **lee como data sources** y los valida; no los crea.

---

## Obtener outputs de Terraform

```bash
cd infra/terraform/envs/dev

# Lista de todos los outputs.
terraform output

# Outputs específicos que vas a necesitar.
terraform output db_vm_private_ip
terraform output -raw db_vm_ssh_private_key
terraform output -raw db_password
terraform output -raw gke_cluster_name
terraform output -raw gke_endpoint
terraform output -raw gke_ca_cert
terraform output -raw bastion_public_ip
terraform output -raw ingress_static_ip
terraform output -raw backup_bucket_name
```

---

## Configurar los secrets de GitHub Actions

Una vez que `terraform apply` terminó, el script `scripts/generate-github-secrets.sh` configura automáticamente los secrets NUEVOS en GitHub:

```bash
./scripts/generate-github-secrets.sh
# Opcional: DRY_RUN=1 ./scripts/generate-github-secrets.sh
```

Este script:

1. Lee los outputs de Terraform.
2. Ejecuta `gh secret set` para los secrets generados por Terraform.
3. Imprime qué secrets **no** puede generar (los existentes, provistos manualmente).

**Secrets existentes** que NO genera el script (configurar manualmente con `gh secret set`):

| Secret | Valor típico |
|---|---|
| `GCP_PROJECT_ID` | `sa-proyecto-498704` |
| `GCP_WIF_PROVIDER` | el full resource name que ya existe |
| `GCP_SERVICE_ACCOUNT` | el email del SA que ya existe |
| `DOCKERHUB_USERNAME` | tu usuario de DockerHub |
| `DOCKERHUB_TOKEN` | access token de DockerHub |
| `JWT_SECRET` | `openssl rand -hex 32` (ponlo también en el vault de Ansible) |
| `SMTP_USER` | tu correo del equipo |
| `SMTP_PASSWORD` | app password del correo |
| `STORAGE_*` | credenciales de GCS/MinIO |
| `CERT_MANAGER_EMAIL` | correo del equipo para Let's Encrypt |
| `ANSIBLE_VAULT_PASSWORD` | la contraseña que uses para `ansible-vault` |

Lista completa con detalles en [`../docs/infra/secretos-para-github-actions.md`](../docs/infra/secretos-para-github-actions.md).

---

## Ansible: prerrequisitos

```bash
sudo apt-get install -y ansible
ansible-galaxy collection install -r infra/ansible/requirements.yml
```

Las colecciones instaladas son:

- `community.docker` — para `docker_compose_v2`.
- `community.postgresql` — para crear roles/BDs/verificar triggers.
- `kubernetes.core` — para instalar NGINX Ingress y cert-manager con Helm.
- `community.general`, `ansible.posix` — utilidades varias.

---

## Ansible: generar inventario dinámico

El script lee los outputs de Terraform y genera el inventario con las IPs reales:

```bash
./infra/ansible/inventories/production/dynamic_inventory.sh
cat infra/ansible/inventories/production/hosts.ini
```

Output esperado:

```ini
[db_servers]
db-vm ansible_host=10.30.0.X

[bastion]
bastion-vm ansible_host=34.x.x.x

[db_servers:vars]
ansible_user=ansible
ansible_ssh_private_key_file=~/.ssh/quetxal_gcp
...
```

> El archivo `hosts.ini` está en `.gitignore` (cada operador genera el suyo).

---

## Ansible: crear el vault

```bash
# 1. Copiar la plantilla.
cp infra/ansible/inventories/production/group_vars/all/vault.yml.example \
   infra/ansible/inventories/production/group_vars/all/vault.yml

# 2. Editar vault.yml y rellenar los secretos.
#    El valor de vault_db_password debe ser el output `terraform output -raw db_password`.

# 3. Cifrar el archivo con una contraseña maestra.
ansible-vault encrypt infra/ansible/inventories/production/group_vars/all/vault.yml
# Te pedirá la contraseña. Guárdala en un gestor de passwords.
# Esta misma contraseña la pones en el secret ANSIBLE_VAULT_PASSWORD de GitHub.
```

> ⚠️ El archivo `vault.yml` está en `.gitignore`. No commitear nunca en claro.

---

## Ansible: correr los playbooks

```bash
# 0. Exportar la password del vault.
export ANSIBLE_VAULT_PASSWORD="<la que usaste al encrypt>"
echo "$ANSIBLE_VAULT_PASSWORD" > /tmp/.vault_pass
chmod 600 /tmp/.vault_pass

# 1. Probar conectividad.
cd infra/ansible
ansible -i inventories/production/hosts.ini all -m ping \
  --vault-password-file /tmp/.vault_pass

# 2. Bootstrap de paquetes base + Docker en la db-vm.
ansible-playbook -i inventories/production/hosts.ini \
  --vault-password-file /tmp/.vault_pass playbooks/bootstrap.yml

# 3. Levantar las 6 BDs PostgreSQL vía docker compose.
ansible-playbook -i inventories/production/hosts.ini \
  --vault-password-file /tmp/.vault_pass playbooks/db-stack.yml

# 4. Crear roles de aplicación, verificar triggers, programar backups.
ansible-playbook -i inventories/production/hosts.ini \
  --vault-password-file /tmp/.vault_pass playbooks/db-secure.yml

# 5. Configurar kubectl para que Ansible pueda operar el clúster.
cd ..
gcloud container clusters get-credentials quetxal-gke \
  --zone us-central1-a --project sa-proyecto-498704
cd ansible

# 6. Instalar NGINX Ingress Controller y cert-manager en GKE.
ansible-playbook -i inventories/production/hosts.ini \
  --vault-password-file /tmp/.vault_pass playbooks/cluster-addons.yml

# 7. Verificación final.
ansible-playbook -i inventories/production/hosts.ini \
  --vault-password-file /tmp/.vault_pass playbooks/verify.yml

# 8. Limpiar.
rm -f /tmp/.vault_pass
unset ANSIBLE_VAULT_PASSWORD
```

Para correr **todo en una sola orden**:

```bash
ansible-playbook -i inventories/production/hosts.ini \
  --vault-password-file /tmp/.vault_pass playbooks/site.yml
```

`site.yml` importa los 5 playbooks en orden.

---

## Verificación final

Después de correr todos los playbooks:

```bash
# 1. BDs responden.
ssh -i ~/.ssh/quetxal_gcp ansible@10.30.0.X \
  "docker exec quetxal-auth-db pg_isready -U postgres"

# 2. Clúster GKE tiene nodos Ready.
kubectl get nodes

# 3. NGINX Ingress está corriendo.
kubectl -n ingress-nginx get pods

# 4. cert-manager está corriendo.
kubectl -n cert-manager get pods

# 5. ClusterIssuer letsencrypt-prod está Ready.
kubectl get clusterissuer

# 6. Conectividad desde un Pod hacia la db-vm (requiere un Pod de prueba).
kubectl run -it --rm --restart=Never --image=postgres:15-alpine \
  -n quetxal-tv-prod pg-test -- \
  psql -h 10.30.0.X -U app_user -d auth_service_db -c "SELECT 1;"
```

---

## Disaster recovery

Si la PC del operador falla, desde **cualquier otra PC** con `gcloud` autenticado:

```bash
git clone <repo-url> quetxal-tv
cd quetxal-tv
gcloud auth application-default login
gcloud config set project sa-proyecto-498704

# Inicializar Terraform apuntando al bucket remoto.
cd infra/terraform/envs/dev
terraform init
terraform plan  -var-file=../../tfvars/dev.tfvars
# Si todo está sincronizado: "No changes. Infrastructure is up-to-date."

# Para destruir TODO (fin de semestre):
terraform destroy -var-file=../../tfvars/dev.tfvars
```

Lo que se puede recuperar del state remoto (con `terraform output`):
- Llave SSH privada de la db-vm.
- Password de las BDs.
- IPs privadas/públicas de todos los recursos.

Lo que **no** se puede recuperar (lo pierdes si tu PC muere):
- `vault.yml` (si lo descifraste en claro alguna vez y no lo respaldaste en un gestor de passwords).
- `~/.ssh/quetxal_gcp` (puedes regenerarla con `terraform output -raw db_vm_ssh_private_key`, pero Terraform la rotará la próxima vez que cambies el recurso).

Más detalles en [`../docs/infra/disaster-recovery.md`](../docs/infra/disaster-recovery.md).
