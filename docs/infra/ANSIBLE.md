# Ansible — Automatización de VMs

Ansible es la herramienta de **Configuration Management** que se aplica sobre los recursos de cómputo que Terraform acaba de crear. Mientras Terraform se encarga del _qué_ (qué recursos existen en la nube), Ansible se encarga del _cómo_ (qué software corre dentro de cada VM, cómo se inicializa, cómo se asegura).

En Quetxal TV, Ansible se usa específicamente para:
- **Configurar las VMs de base de datos externas** con PostgreSQL, archivos de configuración, bases de datos iniciales, DDLs.
- **Instalar el cliente de Kubernetes** (`kubectl`, `gke-gcloud-auth-plugin`) y los add-ons del cluster (`nginx-ingress`, `cert-manager`).
- **Aprovisionar las VMs de desarrollo** con Docker, `gcloud`, Node.js, Go, Python, Ansible y las herramientas base.

> **Justificación del uso de Ansible.** Ansible fue elegido sobre alternativas como Chef, Puppet o Salt por su modelo **agentless**: no requiere instalar un cliente en los nodos administrados, sólo necesita acceso SSH (o WinRM). Esto reduce drásticamente la superficie de ataque, simplifica el setup inicial y permite re-aprovisionar una VM desde cero en minutos. La sintaxis declarativa de los Playbooks (YAML) hace que las tareas sean legibles como documentación, lo que encaja con la disciplina de IaC que el proyecto ya tiene en Terraform. La estructura de **Roles** (agrupar tareas, variables, archivos y templates por servicio) reusa código entre playbooks y mantiene los runbooks auditables.

## 1. Marco Teórico: ¿Qué es Ansible y cómo funciona?

### 1.1 Automatización sin agentes (agentless)

A diferencia de Puppet, Chef o Salt, Ansible **no instala un daemon en los nodos administrados**. La única dependencia es:

- **Python 3** (ya viene en la mayoría de las VMs Linux modernas).
- **Acceso SSH** (puerto 22 abierto entre el runner de Ansible y las VMs).
- **Inventario** que liste las VMs a administrar.

El runner de Ansible se conecta a cada VM vía SSH, ejecuta módulos de forma remota y devuelve el resultado.

### 1.2 Conexión SSH

```
┌──────────────┐  SSH (puerto 22)  ┌──────────────┐
│              │ ──────────────────▶ │              │
│   runner     │  ansible-playbook  │  VM de       │
│  (laptop /   │  invoca módulos    │  base de     │
│  bastion)    │ ──────────────────▶ │  datos       │
│              │  python -m ansible │              │
└──────────────┘                     └──────────────┘
```

Los módulos Ansible (por ejemplo, `apt`, `copy`, `template`, `service`) se ejecutan en la VM remota a través de SSH. Ansible sólo orquesta.

### 1.3 Estructura de Playbooks

Un **Playbook** es un archivo YAML que describe, en orden, las tareas a ejecutar sobre un grupo de VMs. Un playbook típico tiene esta estructura:

```yaml
- name: Configurar PostgreSQL en VMs de base de datos
  hosts: db_servers
  become: true
  vars:
    postgres_version: "15"
    db_password: "{{ vault_db_password }}"
  roles:
    - role: postgres_stack
    - role: db_init
      vars:
        ddl_path: ./sql/
  tasks:
    - name: Verificar que postgres está corriendo
      ansible.builtin.service:
        name: postgresql
        state: started
        enabled: true
```

- `hosts: db_servers` indica el grupo de VMs a atacar (definido en el inventario).
- `become: true` activa sudo.
- `vars` declara variables locales al playbook.
- `roles` aplica Roles reutilizables.
- `tasks` define pasos inline.

### 1.4 Roles

Un **Role** es un directorio con una estructura estándar que agrupa tareas, variables, templates y archivos relacionados. Esto permite reusar código entre playbooks:

```yaml
roles/
├── common/          # usuario, paquetes base, timezone
├── docker/          # instala docker engine
├── postgres_stack/  # instala postgresql, configura cluster
├── db_init/         # crea DBs, usuarios, DDL
├── gke_addons/      # nginx-ingress, cert-manager
└── backup/          # cron de pg_dump
```

La estructura estándar de un Role es:

```
roles/postgres_stack/
├── tasks/main.yml
├── handlers/main.yml
├── templates/postgresql.conf.j2
├── files/pg_hba.conf
├── vars/main.yml
├── defaults/main.yml
└── meta/main.yml
```

Ansible busca automáticamente estos archivos al referenciar `role: postgres_stack` en un playbook.

### 1.5 Handlers

Los **handlers** son tareas que sólo se ejecutan cuando algo cambia (por ejemplo, reiniciar `postgresql` si se modificó `postgresql.conf`). Un handler se invoca con `notify` desde una task:

```yaml
- name: Copiar configuración de PostgreSQL
  ansible.builtin.template:
    src: postgresql.conf.j2
    dest: /etc/postgresql/15/main/postgresql.conf
  notify: restart postgresql
```

### 1.6 Flujo de ejecución

```
┌──────────────────────┐
│ Inventario            │  lista de VMs (production/hosts.ini)
└──────────┬───────────┘
           │
           ▼
┌──────────────────────┐
│ Playbook              │  descripción de tareas
└──────────┬───────────┘
           │  lee roles, vars, secrets (Ansible Vault)
           ▼
┌──────────────────────┐
│ Runner Ansible        │  abre conexión SSH a cada VM
└──────────┬───────────┘
           │  ejecuta módulos (apt, copy, service)
           ▼
┌──────────────────────┐
│ VMs objetivo          │  ejecutan python -m ansible
└──────────────────────┘  aplican cambios, devuelven resultados
```

---

## 2. Configuración paso a paso

### 2.1 Pre-requisitos

1. **Terraform ya aplicado** (las VMs existen y sus IPs son conocidas).
2. **Ansible >= 2.14** instalado en la máquina runner.
3. **SSH key** del runner publicada en cada VM (Terraform inyecta la clave pública vía `metadata` block).
4. **Archivo de inventario** con las IPs de las VMs.

### 2.2 Estructura del repositorio Ansible

```
infra/ansible/
├── ansible.cfg              # configuración del runner
├── requirements.yml         # dependencias de colecciones
├── inventories/production/
│   └── hosts.ini            # lista de VMs por grupo
├── playbooks/
│   ├── site.yml             # playbook principal
│   ├── bootstrap.yml        # inicializa VMs nuevas
│   ├── db-stack.yml         # instala PostgreSQL
│   ├── db-secure.yml        # aplica hardening
│   ├── cluster-addons.yml   # nginx-ingress, cert-manager
│   ├── ddl-verify.yml       # valida que las DDLs corrieron
│   └── verify.yml           # smoke local
└── roles/
    ├── common/
    ├── docker/
    ├── postgres_stack/
    ├── db_init/
    ├── gke_addons/
    └── backup/
```

### 2.3 Verificar conectividad con `ping`

Antes de cualquier playbook, se prueba que el runner alcanza las VMs:

```bash
cd infra/ansible
ansible -i inventories/production/hosts.ini all -m ping
```

![Ansible ping](./imgs/01-ansible-ping.png)

### 2.4 Bootstrap inicial de las VMs

`playbooks/bootstrap.yml` se ejecuta una vez por VM nueva. Instala paquetes base, configura timezone, crea el usuario `deploy`, deshabilita login por contraseña y habilita sudo sin password para ese usuario:

```bash
ansible-playbook -i inventories/production/hosts.ini playbooks/bootstrap.yml
```

![Bootstrap de VMs](./imgs/02-bootstrap.png)

### 2.5 Levantar el stack de base de datos

`playbooks/db-stack.yml` aplica el Role `postgres_stack` que instala PostgreSQL 15, inicializa el cluster, configura la conexión local y crea las carpetas de datos:

```bash
ansible-playbook -i inventories/production/hosts.ini playbooks/db-stack.yml
```

![Stack de DB arriba](./imgs/03-db-stack-up.png)

### 2.6 Aplicar hardening a PostgreSQL

`playbooks/db-secure.yml` aplica configuraciones de seguridad: cambia `listen_addresses`, configura `pg_hba.conf` para que sólo la subred de negocio acceda, crea los roles de aplicación y rota las contraseñas:

```bash
ansible-playbook -i inventories/production/hosts.ini playbooks/db-secure.yml
```

![DB securizada](./imgs/04-db-secure.png)

### 2.7 Verificar la instalación

`playbooks/verify.yml` corre smoke tests contra las VMs: comprueba que PostgreSQL responde, que el puerto 5432 está abierto desde la subred correcta, que el backup cron existe:

```bash
ansible-playbook -i inventories/production/hosts.ini playbooks/verify.yml
```

![Verificación final](./imgs/05-verify.png)

### 2.8 Add-ons del cluster GKE

`playbooks/cluster-addons.yml` aplica el Role `gke_addons` que instala `nginx-ingress` y `cert-manager` mediante `helm` desde la máquina runner:

```bash
ansible-playbook -i inventories/production/hosts.ini playbooks/cluster-addons.yml
```

![nginx-ingress instalado](./imgs/06-nginx-ingress.png)

![cert-manager instalado](./imgs/07-cert-manager.png)

### 2.9 Log completo de ejecución (extracto)

Un run completo de los playbooks principales sobre las VMs de la capa de Datos produce una salida similar a:

```
PLAY [Configurar PostgreSQL en VMs de base de datos] **************************

TASK [Gathering Facts] *********************************************************
ok: [db-auth]
ok: [db-subscription]
ok: [db-catalog]
ok: [db-rating]
ok: [db-history]
ok: [db-notification]
ok: [db-recommendation]

TASK [postgres_stack : install postgres] ***************************************
changed: [db-auth]
changed: [db-subscription]
changed: [db-catalog]
...

TASK [postgres_stack : configure cluster] **************************************
changed: [db-auth]
changed: [db-subscription]
...

TASK [db_init : create databases] *********************************************
changed: [db-auth]
changed: [db-subscription]
...

TASK [db_init : load ddl] *****************************************************
ok: [db-auth]
ok: [db-subscription]
...

PLAY RECAP *********************************************************************
db-auth                : ok=12   changed=4    failed=0
db-subscription        : ok=12   changed=4    failed=0
db-catalog             : ok=12   changed=4    failed=0
db-rating              : ok=12   changed=4    failed=0
db-history             : ok=12   changed=4    failed=0
db-notification        : ok=12   changed=4    failed=0
db-recommendation      : ok=12   changed=4    failed=0
```

---

## 3. Tabla resumen de la cobertura Ansible

| VM / Capa | Playbook | Roles aplicados | Documentado en | Captura |
|---|---|---|---|---|
| Todas (conectividad) | `ping` (ad-hoc) | — | §2.3 | 01-ansible-ping.png |
| Todas (bootstrap) | `bootstrap.yml` | `common` | §2.4 | 02-bootstrap.png |
| DB (instalar stack) | `db-stack.yml` | `postgres_stack` | §2.5 | 03-db-stack-up.png |
| DB (seguridad) | `db-secure.yml` | `db_init` | §2.6 | 04-db-secure.png |
| DB (verificación) | `verify.yml` | — | §2.7 | 05-verify.png |
| Cluster GKE | `cluster-addons.yml` | `gke_addons` | §2.8 | 06-nginx-ingress.png, 07-cert-manager.png |
