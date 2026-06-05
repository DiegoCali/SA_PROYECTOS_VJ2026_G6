package client

import (
	"context"

	pb "history-service/internal/pb/catalogo"
)

type CatalogClient struct {
	client pb.CatalogServiceClient
}

func NewCatalogClient(addr string) *CatalogClient {
	return &CatalogClient{}
}

func (c *CatalogClient) GetContentMetadata(ctx context.Context, contenidoID string) (*pb.ContentMetadataResponse, error) {
	return c.client.GetContentMetadata(ctx, &pb.ContentMetadataRequest{
		ContenidoId: contenidoID,
	})
}
