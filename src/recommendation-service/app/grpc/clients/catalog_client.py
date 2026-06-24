from __future__ import annotations

import grpc

from app.infrastructure.proto_loader import load_catalog_proto


class CatalogClient:
    def __init__(self, address: str):
        self._channel = grpc.insecure_channel(address)
        catalog_pb2, catalog_pb2_grpc = load_catalog_proto()
        self._catalog_pb2 = catalog_pb2
        self._stub = catalog_pb2_grpc.CatalogServiceStub(self._channel)

    def get_content_detail(self, content_id: str) -> dict | None:
        request = self._catalog_pb2.GetContentDetailRequest(id=content_id)
        response = self._stub.GetContentDetail(request)
        if not response.success:
            return None
        item = response.data
        return {
            "id": item.id,
            "titulo": item.titulo,
            "sinopsis": item.sinopsis,
            "tipo_contenido": item.tipo_contenido,
            "anio_estreno": item.anio_estreno,
            "duracion_minutos": item.duracion_minutos,
            "clasificacion_edad": item.clasificacion_edad,
            "url_poster": item.url_poster,
            "generos": list(item.generos),
        }

    def search_content_by_genre(self, genero: str, tipo: str | None = None, limit: int = 20) -> list[dict]:
        request = self._catalog_pb2.SearchContentRequest(genero=genero)
        if tipo:
            request.tipo = tipo
        response = self._stub.SearchContent(request)
        if not response.success:
            return []
        results = []
        for item in response.data[:limit]:
            results.append({
                "id": item.id,
                "titulo": item.titulo,
                "sinopsis": item.sinopsis,
                "tipo_contenido": item.tipo_contenido,
                "anio_estreno": item.anio_estreno,
                "duracion_minutos": item.duracion_minutos,
                "clasificacion_edad": item.clasificacion_edad,
                "url_poster": item.url_poster,
                "generos": list(item.generos),
            })
        return results

    def close(self):
        self._channel.close()
