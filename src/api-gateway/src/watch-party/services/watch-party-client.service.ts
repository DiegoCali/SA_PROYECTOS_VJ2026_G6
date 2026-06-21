import { Inject, Injectable } from '@nestjs/common';
import * as NestMicroservices from '@nestjs/microservices';
import { Observable, firstValueFrom, timeout } from 'rxjs';

type ClientGrpc = NestMicroservices.ClientGrpc;

export interface PlaybackState {
  isPlaying: boolean;
  currentTimeSec: number;
  serverTimeMs: number;
}

export interface RoomEvent {
  type: 'sync' | 'member-joined' | 'member-left' | 'closed';
  code: string;
  originUserId: string;
  playback?: PlaybackState;
  reason?: string;
}

interface CreateRoomResponse {
  ok: boolean;
  code?: string;
  message?: string;
}
interface JoinRoomResponse {
  ok: boolean;
  contentId?: string;
  playback?: PlaybackState;
  message?: string;
}
interface OperationResponse {
  ok: boolean;
  message?: string;
}

interface WatchPartyServiceGrpc {
  createRoom(req: {
    userId: string;
    contentId: string;
  }): Observable<CreateRoomResponse>;
  joinRoom(req: { code: string; userId: string }): Observable<JoinRoomResponse>;
  updatePlayback(req: {
    code: string;
    userId: string;
    isPlaying: boolean;
    currentTimeSec: number;
  }): Observable<OperationResponse>;
  endRoom(req: { code: string; userId: string }): Observable<OperationResponse>;
  leaveRoom(req: {
    code: string;
    userId: string;
  }): Observable<OperationResponse>;
  subscribeEvents(req: Record<string, never>): Observable<RoomEvent>;
}

/**
 * Cliente gRPC del api-gateway hacia watch-party-service. Toda la lógica de
 * dominio vive en el microservicio; este servicio solo traduce llamadas.
 */
@Injectable()
export class WatchPartyClientService {
  private grpcRef?: WatchPartyServiceGrpc;

  constructor(
    @Inject('WATCH_PARTY_SERVICE') private readonly client: ClientGrpc,
  ) {}

  // Inicialización perezosa: independiente del orden de los lifecycle hooks
  // (el gateway abre el stream en afterInit, que puede correr antes que un
  // onModuleInit). getService es seguro de llamar tras la inyección.
  private get grpc(): WatchPartyServiceGrpc {
    if (!this.grpcRef) {
      this.grpcRef =
        this.client.getService<WatchPartyServiceGrpc>('WatchPartyService');
    }
    return this.grpcRef;
  }

  createRoom(userId: string, contentId: string): Promise<CreateRoomResponse> {
    return firstValueFrom(
      this.grpc.createRoom({ userId, contentId }).pipe(timeout(5000)),
    );
  }

  joinRoom(code: string, userId: string): Promise<JoinRoomResponse> {
    return firstValueFrom(
      this.grpc.joinRoom({ code, userId }).pipe(timeout(5000)),
    );
  }

  updatePlayback(
    code: string,
    userId: string,
    isPlaying: boolean,
    currentTimeSec: number,
  ): Promise<OperationResponse> {
    return firstValueFrom(
      this.grpc
        .updatePlayback({ code, userId, isPlaying, currentTimeSec })
        .pipe(timeout(5000)),
    );
  }

  endRoom(code: string, userId: string): Promise<OperationResponse> {
    return firstValueFrom(
      this.grpc.endRoom({ code, userId }).pipe(timeout(5000)),
    );
  }

  leaveRoom(code: string, userId: string): Promise<OperationResponse> {
    return firstValueFrom(
      this.grpc.leaveRoom({ code, userId }).pipe(timeout(5000)),
    );
  }

  /** Server-streaming: emite cada RoomEvent que publica el microservicio. */
  subscribeEvents(): Observable<RoomEvent> {
    return this.grpc.subscribeEvents({});
  }
}
