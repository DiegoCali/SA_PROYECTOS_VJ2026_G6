package main

import "fmt"

func main() {
	fmt.Println("history-service: hello world")

	fmt.Println("Internal packages:")
	fmt.Println("  - config:    carga variables de entorno")
	fmt.Println("  - database:  conexión PostgreSQL (sin ORM, raw SQL)")
	fmt.Println("  - repository: capa de acceso a datos con UPSERT")
	fmt.Println("  - service:   lógica de negocio (orquesta repo + gRPC client a Catálogo)")
	fmt.Println("  - server:    handlers gRPC del HistoryService")
	fmt.Println("  - client:    cliente gRPC para consultar metadata al CatalogService")
	fmt.Println("  - pb:        código generado desde protos en src/protobufs/historial-catalogo/")
}
