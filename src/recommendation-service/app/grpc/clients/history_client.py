from __future__ import annotations

import grpc

from app.infrastructure.proto_loader import load_history_proto


class HistoryClient:
    def __init__(self, address: str):
        self._channel = grpc.insecure_channel(address)
        history_pb2, history_pb2_grpc = load_history_proto()
        self._history_pb2 = history_pb2
        self._stub = history_pb2_grpc.HistoryServiceStub(self._channel)

    def list_recent_history(self, profile_id: str, limit: int = 30) -> list[dict]:
        request = self._history_pb2.ListRecentHistoryRequest(perfil_id=profile_id, limit=limit)
        response = self._stub.ListRecentHistory(request)
        results = []
        for item in response.historial:
            results.append({
                "contenido_id": item.contenido_id,
                "episodio_id": item.episodio_id if item.HasField("episodio_id") else None,
                "progreso_segundos": item.progreso_segundos,
                "duracion_total_segundos": item.duracion_total_segundos,
                "completado": item.completado,
                "ultima_reproduccion_en": item.ultima_reproduccion_en,
            })
        return results

    def close(self):
        self._channel.close()
