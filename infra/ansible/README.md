# Ansible — Configuración automatizada de Quetxal TV

Automatización sin agentes (agentless) de toda la configuración de las VMs y de los addons del clúster GKE.

## Marco teórico

### ¿Qué es Ansible?

Ansible es una herramienta de automatización **agentless**: se conecta a los nodos remotos vía SSH (Linux) o WinRM (Windows) y ejecuta módulos Python que describen el estado deseado. No requiere instalar un daemon en los nodos gestionados.

### Inventarios

Un **inventario** es la lista de nodos que Ansible gestionará, agrupados lógicamente:

- **Estático:** archivo `hosts.ini` o `hosts.yml` declarado manualmente.
- **Dinámico:** script o plugin que genera el inventario en tiempo de ejecución (ideal para infraestructura aprovisionada por Terraform).

En este proyecto, el inventario se genera con `inventories/production/dynamic_inventory.sh`, que lee los outputs de Terraform.

### Playbooks, Roles, Tasks

- **Task:** una acción atómica (instalar paquete, copiar archivo, reiniciar servicio).
- **Play:** un conjunto de tasks ejecutadas en un grupo de hosts.
- **Playbook:** archivo YAML con uno o más plays.
- **Role:** directorio con estructura estándar (`tasks/`, `handlers/`, `templates/`, `files/`, `vars/`, `defaults/`) que agrupa funcionalidad reutilizable.

### Handlers

Tasks que se ejecutan **solo cuando otra task notifica un cambio** (ej.: reiniciar Nginx solo si la configuración cambió). Se definen en `roles/<rol>/handlers/main.yml`.

### Templates Jinja2

Archivos con placeholders `{{ variable }}` que se renderizan en el nodo remoto. Útiles para archivos de configuración que requieren valores por host.

### Ansible Vault

Cifrado de archivos con contraseñas sensibles. El archivo cifrado puede committearse al repo. Se descifra con la contraseña maestra en tiempo de ejecución.

```bash
ansible-vault encrypt group_vars/all/vault.yml
ansible-vault view group_vars/all/vault.yml
ansible-vault edit group_vars/all/vault.yml
```

### Módulos clave usados

- `ansible.builtin.apt` — instalar paquetes Debian.
- `community.docker.docker_compose_v2` — gestionar stacks Docker Compose.
- `community.postgresql.postgresql_db`, `postgresql_user` — crear BDs y roles.
- `kubernetes.core.helm`, `k8s`, `k8s_info` — gestionar recursos Kubernetes.
- `ansible.builtin.cron` — programar backups.

## Prerrequisitos

- [Ansible](https://docs.ansible.com/ansible/latest/installation_guide/index.html) ≥ 9.0
- Colecciones: `community.docker`, `community.postgresql`, `kubernetes.core`, `community.general`.
- [`helm`](https://helm.sh/docs/intro/install/) instalado localmente.
- [`kubectl`](https://kubernetes.io/docs/tasks/tools/) configurado contra el clúster GKE.
- Llave SSH privada de la `db-vm` en `~/.ssh/quetxal_gcp` (obtenida con `terraform output -raw db_vm_ssh_private_key`).
- Credenciales GCP para que `kubectl`/`helm` operen sobre el clúster:

```bash
gcloud container clusters get-credentials quetxal-gke --zone us-central1-a --project sa-proyecto-498704
```

## Estructura del código

```
ansible/
├── ansible.cfg                  # Configuración global
├── requirements.yml             # Colecciones requeridas
├── inventories/
│   └── production/
│       ├── hosts.ini.example    # Plantilla del inventario
│       ├── dynamic_inventory.sh # Genera hosts.ini desde outputs de TF
│       └── group_vars/
│           ├── all.yml
│           ├── all/vault.yml.example
│           ├── db_servers.yml
│           └── gke_cluster.yml
├── playbooks/
│   ├── site.yml                 # Orquestador: ejecuta todos los roles
│   ├── bootstrap.yml            # Python, Docker, paquetes base (db-vm)
│   ├── db-stack.yml             # Levanta 6 PostgreSQL vía docker compose
│   ├── db-secure.yml            # Crea roles, BDs, DDL, triggers
│   ├── cluster-addons.yml       # Instala nginx-ingress y cert-manager en GKE
│   └── verify.yml               # Healthchecks
└── roles/
    ├── common/                  # Paquetes base, UFW, fail2ban
    ├── docker/                  # Instala Docker CE + compose plugin
    ├── postgres_stack/          # Docker compose con 6 PostgreSQL
    │   ├── tasks/
    │   │   ├── main.yml
    │   │   ├── compose.yml
    │   │   └── init.yml
    │   ├── templates/
    │   │   ├── docker-compose.yml.j2
    │   │   ├── .env.j2
    │   │   └── pg_hba.conf.j2
    │   ├── files/ddl/           # Copia DDL desde src/*/ddl
    │   └── handlers/
    ├── db_init/                 # Crea users, BDs, aplica DDL, verifica triggers
    ├── gke_addons/              # nginx-ingress + cert-manager
    │   ├── tasks/
    │   │   ├── main.yml
    │   │   ├── nginx.yml
    │   │   ├── cert-manager.yml
    │   │   └── verify.yml
    │   └── templates/
    │       └── letsencrypt-issuer.yaml.j2
    └── backup/                  # Cron pg_dump → GCS
```

## Configuración paso a paso

> A continuación se documenta el flujo completo. **Las capturas de pantalla se insertan en los bloques `<!-- CAPTURA -->` que el operador completará manualmente.**

### 1. Instalar dependencias locales

```bash
cd infra/ansible
ansible-galaxy collection install -r requirements.yml
```

### 2. Generar inventario dinámico desde Terraform

```bash
# Asegurarse de haber corrido `terraform apply` antes.
./inventories/production/dynamic_inventory.sh
cat inventories/production/hosts.ini
```

El script lee `db_vm_private_ip` y `bastion_public_ip` desde el state de Terraform y genera `hosts.ini`.

### 3. Probar conectividad

```bash
ansible -i inventories/production/hosts.ini all -m ping
```

<!-- CAPTURA: 01-ansible-ping.png -->
> **Descripción:** terminal mostrando `ansible all -m ping` con respuesta `SUCCESS` y `"ping": "pong"` para `db-vm` y `bastion-vm`.

### 4. Preparar la db-vm (paquetes base + Docker)

```bash
ansible-playbook -i inventories/production/hosts.ini playbooks/bootstrap.yml
```

<!-- CAPTURA: 02-bootstrap.png -->
> **Descripción:** log de Ansible mostrando `ok` y `changed` en tareas de `apt update`, instalación de Docker, y verificación con `docker --version`.

### 5. Levantar la pila de bases de datos

```bash
ansible-playbook -i inventories/production/hosts.ini playbooks/db-stack.yml
```

<!-- CAPTURA: 03-db-stack-up.png -->
> **Descripción:** log de Ansible mostrando tareas del rol `postgres_stack`: copiar `docker-compose.yml`, `docker compose up -d`, y verificación con `docker compose ps` mostrando los 6 servicios `*-db` en estado `running`.

### 6. Asegurar la pila: roles, bases, DDL, triggers

```bash
ansible-playbook -i inventories/production/hosts.ini playbooks/db-secure.yml
```

<!-- CAPTURA: 04-db-secure.png -->
> **Descripción:** log de Ansible mostrando: creación de `app_user` por BD, aplicación de DDL desde `src/*/ddl/`, verificación de triggers de auditoría con `SELECT * FROM information_schema.triggers` (debe listar los triggers de auditoría del proyecto).

### 7. Instalar addons del clúster (NGINX Ingress + cert-manager)

```bash
ansible-playbook -i inventories/production/hosts.ini playbooks/cluster-addons.yml
```

<!-- CAPTURA: 06-nginx-ingress.png -->
> **Descripción:** log de Ansible mostrando instalación del chart `ingress-nginx/ingress-nginx`, y `kubectl get pods -n ingress-nginx` con el controller en `Running`.

<!-- CAPTURA: 07-cert-manager.png -->
> **Descripción:** log de Ansible mostrando instalación del chart `jetstack/cert-manager` y `kubectl get pods -n cert-manager` con los pods en `Running`.

<!-- CAPTURA: 08-issuer-ready.png -->
> **Descripción:** log de Ansible mostrando `kubectl get clusterissuer` con `letsencrypt-prod` en estado `Ready`.

### 8. Verificación final

```bash
ansible-playbook -i inventories/production/hosts.ini playbooks/verify.yml
```

<!-- CAPTURA: 05-verify.png -->
> **Descripción:** log de Ansible mostrando healthchecks: `pg_isready` contra cada BD (debe responder "accepting connections"), `kubectl get ingressclass` (debe listar `nginx`), `kubectl get nodes` (todos `Ready`).

## Conexión con Terraform

El inventario dinámico (`inventories/production/dynamic_inventory.sh`) acopla Ansible a Terraform:

```bash
# Terraform expone las IPs como outputs.
# Ansible las lee y genera el archivo de inventario.
# No hay IPs hardcodeadas en ningún lado.
```

Esto garantiza que si cambias una IP en Terraform (`terraform apply`), el inventario se actualiza con un solo comando.

## Estructura de roles (resumen)

| Rol | Aplica a | Propósito |
|---|---|---|
| `common` | db-vm | Actualizar paquetes, instalar python/pip/curl/git, configurar zona horaria, instalar `unattended-upgrades`. |
| `docker` | db-vm | Instalar Docker CE y plugin compose, agregar usuario al grupo `docker`, habilitar servicio. |
| `postgres_stack` | db-vm | Copiar `docker-compose.yml` y `.env`, levantar 6 PostgreSQL en loopback, configurar `pg_hba.conf`. |
| `db_init` | db-vm | Crear roles y BDs, aplicar DDL desde `src/*/ddl/`, **verificar que los triggers de auditoría existen**. |
| `gke_addons` | localhost | Instalar NGINX Ingress Controller y cert-manager en el clúster GKE vía Helm. |
| `backup` | db-vm | Programar cron que ejecuta `pg_dump` por BD y sincroniza al bucket `quetxal-db-backups`. |

## Buenas prácticas aplicadas

- **Agentless:** solo SSH.
- **Idempotencia:** todas las tasks usan módulos Ansible idempotentes (apt, docker, k8s) o comprueban el estado antes de aplicar cambios.
- **Vault:** secretos cifrados en `group_vars/all/vault.yml`; solo se commitea el `.example`.
- **Inventario dinámico:** evita drift entre Terraform y Ansible.
- **Roles reutilizables:** estructura estándar de Ansible.
- **Handlers:** reinicios de servicios solo cuando hay cambio.
- **Verificación explícita:** tasks de `assert` validan que los triggers y addons estén presentes.
- **Pinned versions:** charts y versiones de Docker fijadas para evitar drift.
