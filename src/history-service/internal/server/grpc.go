package server

import (
	"context"
	"log"
	"time"

	pb "history-service/internal/pb/historial"
	"history-service/internal/service"
)

// HistoryService is the surface area of service.HistoryService that the
// gRPC handler depends on. Defined here as an interface so that unit
// tests can mock the service without spinning up a real database.
type HistoryService interface {
	GetPlaybackProgress(ctx context.Context, perfilID, contenidoID string, episodioID *string) (*service.PlaybackPoint, error)
	SaveProgress(ctx context.Context, perfilID, contenidoID string, episodioID *string, progresoSegundos int32, duracionTotalSegundos int32, completado bool) (string, error)
	ListRecentHistory(ctx context.Context, perfilID string, limit int32) ([]service.PlaybackSummary, error)
}

type grpcServer struct {
	pb.UnimplementedHistoryServiceServer
	svc HistoryService
}

func NewGRPCServer(svc HistoryService) pb.HistoryServiceServer {
	return &grpcServer{svc: svc}
}

func (s *grpcServer) GetPlaybackProgress(ctx context.Context, req *pb.GetPlaybackProgressRequest) (*pb.PlaybackPoint, error) {
	log.Printf("[gRPC] GetPlaybackProgress: perfil_id=%s contenido_id=%s", req.GetPerfilId(), req.GetContenidoId())
	pt, err := s.svc.GetPlaybackProgress(ctx, req.GetPerfilId(), req.GetContenidoId(), req.EpisodioId)
	if err != nil {
		log.Printf("[gRPC] GetPlaybackProgress error: %v", err)
		return nil, err
	}

	resp := &pb.PlaybackPoint{
		ContenidoId:           pt.ContenidoID,
		ProgresoSegundos:      pt.ProgresoSegundos,
		DuracionTotalSegundos: pt.DuracionTotalSegundos,
		Completado:            pt.Completado,
	}
	if pt.EpisodioID != nil {
		resp.EpisodioId = pt.EpisodioID
	}
	if !pt.UltimaReproduccionEn.IsZero() {
		resp.UltimaReproduccionEn = pt.UltimaReproduccionEn.Format(time.RFC3339)
	}
	return resp, nil
}

func (s *grpcServer) ListRecentHistory(ctx context.Context, req *pb.ListRecentHistoryRequest) (*pb.ListRecentHistoryResponse, error) {
	log.Printf("[gRPC] ListRecentHistory: perfil_id=%s limit=%d", req.GetPerfilId(), req.GetLimit())
	summaries, err := s.svc.ListRecentHistory(ctx, req.GetPerfilId(), req.GetLimit())
	if err != nil {
		log.Printf("[gRPC] ListRecentHistory error: %v", err)
		return nil, err
	}

	resp := &pb.ListRecentHistoryResponse{}
	for _, sm := range summaries {
		ps := &pb.PlaybackSummary{
			ContenidoId:           sm.ContenidoID,
			ProgresoSegundos:      sm.ProgresoSegundos,
			DuracionTotalSegundos: sm.DuracionTotalSegundos,
			Completado:            sm.Completado,
		}
		if sm.EpisodioID != nil {
			ps.EpisodioId = sm.EpisodioID
		}
		if !sm.UltimaReproduccionEn.IsZero() {
			ps.UltimaReproduccionEn = sm.UltimaReproduccionEn.Format(time.RFC3339)
		}
		resp.Historial = append(resp.Historial, ps)
	}
	return resp, nil
}

func (s *grpcServer) SaveProgress(ctx context.Context, req *pb.SaveProgressRequest) (*pb.SaveProgressResponse, error) {
	log.Printf("[gRPC] SaveProgress: perfil_id=%s contenido_id=%s episodio_id=%v progreso=%d duracion=%d completado=%v",
		req.GetPerfilId(), req.GetContenidoId(), req.EpisodioId, req.GetProgresoSegundos(), req.GetDuracionTotalSegundos(), req.GetCompletado())
	id, err := s.svc.SaveProgress(ctx, req.GetPerfilId(), req.GetContenidoId(), req.EpisodioId, req.GetProgresoSegundos(), req.GetDuracionTotalSegundos(), req.GetCompletado())
	if err != nil {
		log.Printf("[gRPC] SaveProgress error: %v", err)
		return nil, err
	}

	return &pb.SaveProgressResponse{
		Success: true,
		Id:      id,
	}, nil
}
