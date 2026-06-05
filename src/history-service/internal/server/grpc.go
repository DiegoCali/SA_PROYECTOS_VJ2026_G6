package server

import (
	"context"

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
	return s.svc.GetPlaybackProgress(ctx, req)
}

func (s *grpcServer) ListRecentHistory(ctx context.Context, req *pb.ListRecentHistoryRequest) (*pb.ListRecentHistoryResponse, error) {
	return s.svc.ListRecentHistory(ctx, req)
}

func (s *grpcServer) SaveProgress(ctx context.Context, req *pb.SaveProgressRequest) (*pb.SaveProgressResponse, error) {
	return s.svc.SaveProgress(ctx, req)
}
