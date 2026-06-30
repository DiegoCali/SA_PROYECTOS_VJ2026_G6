import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import * as NestMicroservices from '@nestjs/microservices';
import { Observable, firstValueFrom } from 'rxjs';

type ClientGrpc = NestMicroservices.ClientGrpc;

export interface PlaybackPoint {
  contenidoId: string;
  episodioId?: string;
  progresoSegundos: number;
  duracionTotalSegundos: number;
  completado: boolean;
  ultimaReproduccionEn: string;
}

export interface PlaybackSummary {
  contenidoId: string;
  episodioId?: string;
  progresoSegundos: number;
  duracionTotalSegundos: number;
  completado: boolean;
  ultimaReproduccionEn: string;
}

export interface PlaybackProgressResponse {
  contenidoId: string;
  episodioId?: string;
  progresoSegundos: number;
  completado: boolean;
  ultimaReproduccionEn: string;
}

export interface ListRecentHistoryResponse {
  historial: PlaybackSummary[];
}

export interface SaveProgressResponse {
  success: boolean;
  id: string;
}

interface HistoryServiceGrpc {
  getPlaybackProgress(request: {
    perfil_id: string;
    contenido_id: string;
    episodio_id?: string;
  }): Observable<PlaybackPoint>;
  listRecentHistory(request: {
    perfil_id: string;
    limit: number;
  }): Observable<ListRecentHistoryResponse>;
  saveProgress(request: {
    perfil_id: string;
    contenido_id: string;
    episodio_id?: string;
    progreso_segundos: number;
    duracion_total_segundos: number;
    completado: boolean;
  }): Observable<SaveProgressResponse>;
}

@Injectable()
export class HistoryClientService implements OnModuleInit {
  private historyGrpc: HistoryServiceGrpc;

  constructor(@Inject('HISTORY_SERVICE') private readonly client: ClientGrpc) {}

  onModuleInit() {
    this.historyGrpc =
      this.client.getService<HistoryServiceGrpc>('HistoryService');
  }

  getPlaybackProgress(
    perfilId: string,
    contenidoId: string,
    episodioId?: string,
  ): Promise<PlaybackPoint> {
    return firstValueFrom(
      this.historyGrpc.getPlaybackProgress({
        perfil_id: perfilId,
        contenido_id: contenidoId,
        episodio_id: episodioId,
      }),
    );
  }

  listRecentHistory(
    perfilId: string,
    limit: number,
  ): Promise<ListRecentHistoryResponse> {
    return firstValueFrom(
      this.historyGrpc.listRecentHistory({ perfil_id: perfilId, limit }),
    );
  }

  saveProgress(
    perfilId: string,
    contenidoId: string,
    progresoSegundos: number,
    duracionTotalSegundos: number,
    completado: boolean,
    episodioId?: string,
  ): Promise<SaveProgressResponse> {
    return firstValueFrom(
      this.historyGrpc.saveProgress({
        perfil_id: perfilId,
        contenido_id: contenidoId,
        episodio_id: episodioId,
        progreso_segundos: progresoSegundos,
        duracion_total_segundos: duracionTotalSegundos,
        completado,
      }),
    );
  }
}
