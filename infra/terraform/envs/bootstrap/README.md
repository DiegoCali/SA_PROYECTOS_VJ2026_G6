# Bootstrap del tfstate

Este entorno se ejecuta **una sola vez** para crear el bucket GCS donde vivirá el state remoto de los demás entornos.

## Pasos

```bash
cd infra/terraform/envs/bootstrap
terraform init
terraform apply -var-file=../../../tfvars/bootstrap.tfvars
```

Notas:
- El backend es **local** (no se puede usar GCS hasta que el bucket exista).
- Una vez creado el bucket, **no destruir** este stack a menos que quieras perder el state remoto (implica recrear todo el state).
- Si el bucket ya existe y solo necesitas reasociar el state del entorno dev, ve a `../dev/README.md`.

## Validación

```bash
terraform output tfstate_bucket_name
# Esperado: quetxal-tfstate

gcloud storage buckets list --project sa-proyecto-498704 | grep tfstate
# Debe listar gs://quetxal-tfstate
```
