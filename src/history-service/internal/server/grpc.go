package server

import (
	"context"
	"time"

	pb "history-service/internal/pb/historial"
	"history-service/internal/service"
)

type grpcServer struct {
	pb.UnimplementedHistoryServiceServer
	svc *service.HistoryService
}

func NewGRPCServer(svc *service.HistoryService) pb.HistoryServiceServer {
	return &grpcServer{svc: svc}
}

func (s *grpcServer) GetPlaybackProgress(ctx context.Context, req *pb.GetPlaybackProgressRequest) (*pb.PlaybackPoint, error) {
	pt, err := s.svc.GetPlaybackProgress(ctx, req.GetPerfilId(), req.GetContenidoId(), req.EpisodioId)
	if err != nil {
		return nil, err
	}

	resp := &pb.PlaybackPoint{
		ContenidoId:      pt.ContenidoID,
		ProgresoSegundos: pt.ProgresoSegundos,
		Completado:       pt.Completado,
	}
	if pt.EpisodioID != nil {
		resp.EpisodioId = &pb.PlaybackPoint_EpisodioId{Value: *pt.EpisodioID}
	}
	if !pt.UltimaReproduccionEn.IsZero() {
		resp.UltimaReproduccionEn = pt.UltimaReproduccionEn.Format(time.RFC3339)
	}
	return resp, nil
}

func (s *grpcServer) ListRecentHistory(ctx context.Context, req *pb.ListRecentHistoryRequest) (*pb.ListRecentHistoryResponse, error) {
	summaries, err := s.svc.ListRecentHistory(ctx, req.GetPerfilId(), req.GetLimit())
	if err != nil {
		return nil, err
	}

	resp := &pb.ListRecentHistoryResponse{}
	for _, sm := range summaries {
		ps := &pb.PlaybackSummary{
			ContenidoId:      sm.ContenidoID,
			ProgresoSegundos: sm.ProgresoSegundos,
			Completado:       sm.Completado,
		}
		if sm.EpisodioID != nil {
			ps.EpisodioId = &pb.PlaybackSummary_EpisodioId{Value: *sm.EpisodioID}
		}
		if !sm.UltimaReproduccionEn.IsZero() {
			ps.UltimaReproduccionEn = sm.UltimaReproduccionEn.Format(time.RFC3339)
		}
		resp.Historial = append(resp.Historial, ps)
	}
	return resp, nil
}

func (s *grpcServer) SaveProgress(ctx context.Context, req *pb.SaveProgressRequest) (*pb.SaveProgressResponse, error) {
	id, err := s.svc.SaveProgress(ctx, req.GetPerfilId(), req.GetContenidoId(), req.EpisodioId, req.GetProgresoSegundos(), req.GetCompletado())
	if err != nil {
		return nil, err
	}

	return &pb.SaveProgressResponse{
		Success: true,
		Id:      id,
	}, nil
}
