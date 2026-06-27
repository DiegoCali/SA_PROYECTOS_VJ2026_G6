# Distribucion fisica y logica del cluster

Este documento describe la distribucion propuesta para el despliegue de Quetxal TV tomando como base los manifiestos y valores definidos en `deployment/kubernetes` y la referencia de staging ubicada en `deployment/staging`.

## 1. Distribucion fisica

El despliegue Kubernetes esta pensado para ejecutarse en un cluster GKE de 3 nodos, segun `deployment/README.md`.

| Elemento | Definicion |
|---|---|
| Plataforma | Kubernetes en GKE |
| Version Kubernetes | 1.25+ |
| Cantidad de nodos | 3 nodos |
| Tipo de nodo | `e2-standard-2` |
| Recursos por nodo | 2 vCPU, 8 GB RAM, 50 GB disco |
| Capacidad total aproximada | 6 vCPU, 24 GB RAM |
| StorageClass esperada | `standard`, basada en discos persistentes de GCP |

La distribucion fisica busca separar responsabilidades por tipo de carga dentro del mismo cluster:

| Tipo de carga | Recursos Kubernetes | Funcion |
|---|---|---|
| Entrada perimetral | `nginx-ingress`, `Ingress`, `LoadBalancer` | Recibe trafico externo HTTP/HTTPS y enruta hacia `client` o `api-gateway`. |
| Presentacion | `client` | Sirve el frontend mediante nginx interno. |
| Orquestacion/API | `api-gateway` | Expone API HTTP/REST y traduce llamadas hacia microservicios internos. |
| Negocio | `auth-service`, `subscription-service`, `catalog-service`, `notification-service`, `rating-service`, `fx-service`, `history-service` | Ejecuta la logica de dominio. |
| Datos | 6 `StatefulSet` PostgreSQL y `redis` | Persistencia por servicio y cache para tipo de cambio. |

Como referencia no Kubernetes, `deployment/staging` modela la misma separacion en 3 VMs:

| VM | Capa | Servicios |
|---|---|---|
| VM1 | Presentacion | `client`, `api-gateway` |
| VM2 | Negocio | Microservicios, `redis` |
| VM3 | Datos | 6 instancias PostgreSQL |

En Kubernetes esa separacion no se implementa por VM fija, sino mediante `Deployments`, `StatefulSets`, `Services`, `requests`, `limits`, `HPA` y el scheduler del cluster.

## 2. Distribucion logica y namespaces

El chart se instala con Helm en un namespace de aplicacion. El README de despliegue usa como namespace principal:

| Namespace | Uso | Definicion actual |
|---|---|---|
| `quetxal-tv-prod` | Ambiente productivo de Quetxal TV | Usado en los comandos `helm upgrade --install` y `kubectl get svc`. |
| `cert-manager` | Operacion de certificados TLS | Creado al instalar `cert-manager`. |
| `kube-system` | Componentes de sistema del cluster | Aloja `metrics-server`, requerido por HPA. |

Para aislar entornos, se recomienda instalar el mismo chart en namespaces separados:

| Ambiente | Namespace recomendado | Objetivo |
|---|---|---|
| Produccion | `quetxal-tv-prod` | Trafico real, TLS, imagenes versionadas estables. |
| Staging | `quetxal-tv-staging` | Validacion previa con la misma topologia logica. |
| Desarrollo compartido | `quetxal-tv-dev` | Pruebas internas, si se requiere un entorno Kubernetes adicional. |

Cada namespace debe tener su propia release Helm, sus propios `Secrets`, `ConfigMaps`, `Services`, `Deployments`, `StatefulSets`, `HPAs` y PVCs. Esto evita mezclar variables sensibles, bases de datos, replicas o trafico entre ambientes.

Ejemplo de instalacion por ambiente:

```bash
helm upgrade --install quetxal ./deployment/kubernetes --namespace quetxal-tv-prod --create-namespace
helm upgrade --install quetxal-staging ./deployment/kubernetes --namespace quetxal-tv-staging --create-namespace
```

## 3. Recursos asignados por Pod

Los recursos se definen en `deployment/kubernetes/values.yaml`. Las BDs **no** viven en este chart: están en la db-vm aprovisionada con Terraform y configurada con Ansible (`infra/ansible/`).

| Componente | Tipo | Replicas base | HPA | CPU request | Mem request | CPU limit | Mem limit |
|---|---|---:|---|---:|---:|---:|---:|
| `api-gateway` | Deployment | 2 | 2-3 replicas, CPU 70% | 100m | 128Mi | 500m | 512Mi |
| `auth-service` | Deployment | 2 | 2-3 replicas, CPU 70% | 100m | 128Mi | 500m | 512Mi |
| `catalog-service` | Deployment | 2 | 2-3 replicas, CPU 70% | 100m | 128Mi | 500m | 512Mi |
| `subscription-service` | Deployment | 2 | 2-3 replicas, CPU 70% | 100m | 128Mi | 500m | 512Mi |
| `fx-service` | Deployment | 2 | 2-3 replicas, CPU 70% | 100m | 128Mi | 500m | 512Mi |
| `history-service` | Deployment | 2 | 2-3 replicas, CPU 70% | 100m | 128Mi | 500m | 512Mi |
| `notification-service` | Deployment | 2 | 2-3 replicas, CPU 70% | 100m | 128Mi | 500m | 512Mi |
| `rating-service` | Deployment | 2 | 2-3 replicas, CPU 70% | 100m | 128Mi | 500m | 512Mi |
| `client` | Deployment | 2 | 2-3 replicas, CPU 70% | 50m | 64Mi | 200m | 256Mi |
| `nginx-ingress` | Deployment | 2 | Sin HPA definido en valores propios | 100m | 128Mi | 500m | 256Mi |
| `redis` | Deployment | 1 | No aplica | 50m | 64Mi | 200m | 256Mi |
| PostgreSQL por base | StatefulSet | 1 por DB | No aplica | 100m | 256Mi | 500m | 512Mi |

Bases PostgreSQL desplegadas como `StatefulSet` independientes:

| StatefulSet | Puerto | Base de datos | Servicio consumidor principal |
|---|---:|---|---|
| `auth-service-db` | 5432 | `auth_service_db` | `auth-service` |
| `subscription-service-db` | 5433 | `subscription_service_db` | `subscription-service` |
| `catalog-service-db` | 5434 | `catalog_service_db` | `catalog-service` |
| `rating-service-db` | 5435 | `rating_service_db` | `rating-service` |
| `history-service-db` | 5436 | `history_service_db` | `history-service` |
| `notification-service-db` | 5437 | `notification_service_db` | `notification-service` |

La reserva minima aproximada indicada en el README es:

| Grupo | CPU request total | Memoria request total |
|---|---:|---:|
| 8 servicios backend, 2 replicas cada uno | 1600m | 2048Mi |
| `client`, 2 replicas | 100m | 128Mi |
| `nginx-ingress`, 2 replicas | 200m | 256Mi |
| PostgreSQL, 6 replicas totales | 600m | 1536Mi |
| `redis`, 1 replica | 50m | 64Mi |
| Total minimo aproximado | 2550m | ~4 GB |

## 4. Mapeo de microservicios por Pod y lenguaje

Los lenguajes se infieren desde `src`: servicios con `package.json` son TypeScript/Node.js, `history-service` contiene `go.mod` y `rating-service` contiene `requirements.txt`.

| Microservicio | Lenguaje | Pod/Deployment | Imagen | Puertos internos | Rol |
|---|---|---|---|---|---|
| `client` | TypeScript/frontend | `quetxal-client` | `<repo>/client:<tag>` | HTTP 80 | Frontend servido por nginx. |
| `api-gateway` | TypeScript/Node.js | `quetxal-api-gateway` | `<repo>/api-gateway:<tag>` | HTTP 3000 | Entrada API REST y orquestador hacia servicios gRPC. |
| `auth-service` | TypeScript/Node.js | `quetxal-auth-service` | `<repo>/auth-service:<tag>` | gRPC 50051, HTTP 3000 | Autenticacion, JWT y sesiones. |
| `subscription-service` | TypeScript/Node.js | `quetxal-subscription-service` | `<repo>/subscription-service:<tag>` | gRPC 50052, HTTP 3002 | Gestion de suscripciones. |
| `catalog-service` | TypeScript/Node.js | `quetxal-catalog-service` | `<repo>/catalog-service:<tag>` | gRPC 50053, HTTP 3003 | Catalogo de contenido. |
| `notification-service` | TypeScript/Node.js | `quetxal-notification-service` | `<repo>/notification-service:<tag>` | gRPC 50054, HTTP 3004 | Notificaciones por correo. |
| `fx-service` | TypeScript/Node.js | `quetxal-fx-service` | `<repo>/fx-service:<tag>` | gRPC 50056, HTTP 3001 | Tasas de cambio y cache con Redis. |
| `history-service` | Go | `quetxal-history-service` | `<repo>/history-service:<tag>` | gRPC 50057, HTTP 3007 | Historial de reproduccion. |
| `rating-service` | Python | `quetxal-rating-service` | `<repo>/rating-service:<tag>` | gRPC 50055, HTTP 3005 | Calificaciones de contenido. |

Nota: el prefijo `quetxal-` corresponde al nombre de la release Helm usado en los ejemplos. Si la release cambia, tambien cambia el nombre final de varios recursos generados por Helm.

## 5. Interaccion con Ingress Controller y API Gateway

El perimetro de entrada esta compuesto por `nginx-ingress` y el recurso `Ingress` definido en `deployment/kubernetes/charts/nginx-ingress/templates/ingress.yaml`.

Flujo externo principal:

```text
Internet
  -> LoadBalancer del nginx-ingress
  -> Ingress quetxal-ingress
  -> /       -> Service quetxal-client:80
  -> /api    -> Service quetxal-api-gateway:3000
```

Reglas del Ingress:

| Path | Servicio destino | Puerto | Funcion |
|---|---|---:|---|
| `/` | `quetxal-client` | 80 | Entrega del frontend. |
| `/api` | `quetxal-api-gateway` | 3000 | Entrada a la API del sistema. |

Cuando TLS esta habilitado, el chart usa:

| Componente | Funcion |
|---|---|
| `cert-manager` | Solicita y renueva certificados. |
| `ClusterIssuer letsencrypt-prod` | Emisor de certificados Let's Encrypt. |
| Secret `quetxal-tls` | Almacena el certificado TLS. |
| Host `quetxal.<EXTERNAL_IP>.nip.io` | Dominio sugerido para exponer el Ingress. |

El API Gateway no expone directamente los microservicios hacia Internet. En su lugar, usa nombres DNS internos de Kubernetes configurados por variables de entorno:

| API Gateway llama a | Host interno | Puerto | Protocolo esperado |
|---|---|---:|---|
| `auth-service` | `auth-service` | 50051 | gRPC |
| `subscription-service` | `subscription-service` | 50052 | gRPC |
| `catalog-service` | `catalog-service` | 50053 | gRPC |
| `rating-service` | `rating-service` | 50055 | gRPC |
| `fx-service` | `fx-service` | 50056 | gRPC |
| `history-service` | `history-service` | 50057 | gRPC |

## 6. Interacciones internas entre servicios

Ademas del API Gateway, algunos microservicios consumen otros servicios internos:

| Servicio origen | Servicio destino | Motivo |
|---|---|---|
| `auth-service` | `notification-service` | Envio de notificaciones relacionadas con autenticacion. |
| `auth-service` | `subscription-service` | Validacion o integracion con suscripciones. |
| `subscription-service` | `fx-service` | Conversiones o calculos con tasas de cambio. |
| `subscription-service` | `notification-service` | Notificaciones asociadas a suscripciones. |
| `notification-service` | `auth-service` | Validacion/integracion con usuarios autenticados. |
| `history-service` | `catalog-service` | Consulta de datos de catalogo desde historial. |
| `fx-service` | `redis` | Cache de tasas de cambio. |

Cada servicio con base de datos se conecta a su PostgreSQL dedicado mediante un `Service` interno `ClusterIP`. Esto mantiene la persistencia aislada por bounded context y evita una base compartida entre todos los microservicios.

## 7. Resumen de la arquitectura logica

```text
Usuario externo
  -> HTTPS/HTTP LoadBalancer
  -> nginx-ingress
  -> Ingress
     -> /    client
     -> /api api-gateway
              -> auth-service          -> auth-service-db
              -> subscription-service  -> subscription-service-db
                                        -> fx-service -> redis
                                        -> notification-service
              -> catalog-service       -> catalog-service-db
              -> rating-service        -> rating-service-db
              -> history-service       -> history-service-db
                                        -> catalog-service
              -> fx-service            -> redis
              -> notification-service  -> notification-service-db
```

La topologia mantiene los microservicios detras de servicios internos `ClusterIP`; solamente el Ingress Controller queda expuesto mediante `LoadBalancer`. La disponibilidad se apoya en 2 replicas base para servicios stateless, HPA hasta 3 replicas, `PodDisruptionBudget` con `minAvailable: 1` y bases de datos separadas como `StatefulSet` con almacenamiento persistente.
