# Screenshots del load test (Locust)

Las siguientes imágenes deben ser capturadas por un humano corriendo
Locust en modo web UI y guardadas en este directorio con los nombres
especificados.

## Cómo arrancar Locust en modo web UI

```bash
source tests/load/.venv/bin/activate
locust -f tests/load/locustfile.py \
  --host=https://quetxal.35.202.160.234.nip.io
```

Luego abrir `http://localhost:8089` en el navegador.

| Archivo | Qué capturar |
|---------|--------------|
| `locust-setup.png` | Pantalla inicial de Locust web UI con los inputs de "Number of users" y "Spawn rate" antes de iniciar el test. |
| `locust-running.png` | Test en curso, mostrando la tabla de "Statistics" y las gráficas de "Response Times" actualizándose. |
| `locust-downloads.png` | Sección "Download results" abajo de la página, con los enlaces a CSV/HTML. |
| `locust-html-report.png` | Reporte HTML final abierto en el navegador (`reports/load/load-report.html`). |
| `locust-csv.png` | Archivo `reports/load/load_stats.csv` abierto en un editor de texto o spreadsheet. |
