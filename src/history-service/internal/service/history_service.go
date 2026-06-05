package service

import (
	"database/sql"

	"history-service/internal/client"
	"history-service/internal/repository"
)

type HistoryService struct {
	repo          repository.Repository
	catalogClient *client.CatalogClient
}

func NewHistoryService(db *sql.DB) *HistoryService {
	return &HistoryService{
		repo:          repository.NewHistoryRepo(db),
		catalogClient: client.NewCatalogClient(""),
	}
}
