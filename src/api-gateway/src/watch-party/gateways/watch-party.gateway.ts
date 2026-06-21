import { Logger } from '@nestjs/common';
import {
  Ack,
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import {
  WatchPartyClientService,
  type RoomEvent,
} from '../services/watch-party-client.service.js';
import { extractUserIdFromSocket } from '../lib/ws-auth.util.js';

interface CreatePayload {
  contentId: string;
}
interface JoinPayload {
  code: string;
}
interface PlaybackPayload {
  isPlaying: boolean;
  currentTimeSec: number;
}

type AckFn<T> = (response: T) => void;

const corsOrigins = (process.env.CORS_ALLOWED_ORIGINS || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

@WebSocketGateway({
  namespace: '/watch-party',
  transports: ['websocket'],
  cors: {
    origin: corsOrigins.length > 0 ? corsOrigins : true,
    credentials: true,
  },
})
export class WatchPartyGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  private readonly logger = new Logger(WatchPartyGateway.name);

  @WebSocketServer()
  private server!: Server;

  // Bookkeeping de transporte: a qué sala/usuario pertenece cada socket, para
  // poder avisar al microservicio cuando el socket se desconecta. (No es dominio.)
  private readonly sockets = new Map<
    string,
    { code: string; userId: string }
  >();

  constructor(private readonly watchParty: WatchPartyClientService) {}

  // Al iniciar, abrir el stream de eventos del microservicio y reenviarlos por
  // socket.io. Reemplaza el broadcast directo que antes hacía el gateway.
  afterInit(): void {
    this.subscribeToRoomEvents();
  }

  handleConnection(client: Socket): void {
    const userId = extractUserIdFromSocket(client);
    if (!userId) {
      client.emit('party:error', { message: 'No autenticado' });
      client.disconnect(true);
      return;
    }
    (client.data as { userId?: string }).userId = userId;
    // Room por usuario, para poder excluir al emisor al reenviar eventos.
    void client.join(`user:${userId}`);
  }

  async handleDisconnect(client: Socket): Promise<void> {
    const tracking = this.sockets.get(client.id);
    if (!tracking) return;
    this.sockets.delete(client.id);
    try {
      await this.watchParty.leaveRoom(tracking.code, tracking.userId);
    } catch (error) {
      this.logger.error(`leaveRoom falló: ${(error as Error).message}`);
    }
  }

  @SubscribeMessage('party:create')
  async onCreate(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: CreatePayload,
    @Ack() callback?: AckFn<{ ok: boolean; code?: string; message?: string }>,
  ): Promise<void> {
    const userId = (client.data as { userId?: string }).userId ?? '';
    if (!body?.contentId) {
      callback?.({ ok: false, message: 'contentId requerido' });
      return;
    }
    try {
      const res = await this.watchParty.createRoom(userId, body.contentId);
      if (res.ok && res.code) {
        await client.join(res.code);
        this.sockets.set(client.id, { code: res.code, userId });
      }
      callback?.({ ok: res.ok, code: res.code, message: res.message });
    } catch (error) {
      this.logger.error(`createRoom falló: ${(error as Error).message}`);
      callback?.({ ok: false, message: 'No se pudo crear la Watch Party' });
    }
  }

  @SubscribeMessage('party:join')
  async onJoin(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: JoinPayload,
    @Ack()
    callback?: AckFn<{
      ok: boolean;
      contentId?: string;
      playback?: unknown;
      message?: string;
    }>,
  ): Promise<void> {
    const userId = (client.data as { userId?: string }).userId ?? '';
    if (!body?.code) {
      callback?.({ ok: false, message: 'Código requerido' });
      return;
    }
    try {
      const res = await this.watchParty.joinRoom(body.code, userId);
      if (res.ok) {
        await client.join(body.code.trim().toUpperCase());
        this.sockets.set(client.id, {
          code: body.code.trim().toUpperCase(),
          userId,
        });
      }
      callback?.({
        ok: res.ok,
        contentId: res.contentId,
        playback: res.playback,
        message: res.message,
      });
    } catch (error) {
      this.logger.error(`joinRoom falló: ${(error as Error).message}`);
      callback?.({ ok: false, message: 'No se pudo unir a la Watch Party' });
    }
  }

  @SubscribeMessage('host:playback')
  async onPlayback(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: PlaybackPayload,
  ): Promise<void> {
    await this.forwardPlayback(client, body);
  }

  @SubscribeMessage('host:heartbeat')
  async onHeartbeat(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: PlaybackPayload,
  ): Promise<void> {
    await this.forwardPlayback(client, body);
  }

  @SubscribeMessage('host:end')
  async onEnd(@ConnectedSocket() client: Socket): Promise<void> {
    const tracking = this.sockets.get(client.id);
    if (!tracking) return;
    try {
      await this.watchParty.endRoom(tracking.code, tracking.userId);
    } catch (error) {
      this.logger.error(`endRoom falló: ${(error as Error).message}`);
    }
  }

  // ── Helpers ──────────────────────────────────────────────────────────────

  private async forwardPlayback(
    client: Socket,
    body: PlaybackPayload,
  ): Promise<void> {
    const tracking = this.sockets.get(client.id);
    if (!tracking) return;
    if (!body || typeof body.currentTimeSec !== 'number') return;
    try {
      // El microservicio valida que sea el anfitrión y, si procede, publica el
      // evento `sync` que vuelve por el stream y se reenvía a los invitados.
      await this.watchParty.updatePlayback(
        tracking.code,
        tracking.userId,
        !!body.isPlaying,
        body.currentTimeSec,
      );
    } catch (error) {
      this.logger.error(`updatePlayback falló: ${(error as Error).message}`);
    }
  }

  // Reenvía a socket.io los eventos que llegan del microservicio por el stream.
  private subscribeToRoomEvents(): void {
    this.watchParty.subscribeEvents().subscribe({
      next: (event) => this.dispatchRoomEvent(event),
      error: (error: Error) => {
        this.logger.error(
          `Stream de eventos cortado: ${error.message}. Reintentando en 2s...`,
        );
        setTimeout(() => this.subscribeToRoomEvents(), 2000);
      },
      complete: () => {
        this.logger.warn('Stream de eventos completado. Reintentando en 2s...');
        setTimeout(() => this.subscribeToRoomEvents(), 2000);
      },
    });
  }

  private dispatchRoomEvent(event: RoomEvent): void {
    const { code, originUserId } = event;
    switch (event.type) {
      case 'sync':
        this.server
          .to(code)
          .except(`user:${originUserId}`)
          .emit('party:sync', event.playback);
        break;
      case 'member-joined':
        this.server
          .to(code)
          .except(`user:${originUserId}`)
          .emit('party:member-joined');
        break;
      case 'member-left':
        this.server.to(code).emit('party:member-left');
        break;
      case 'closed':
        this.server.to(code).emit('party:closed', { reason: event.reason });
        break;
    }
  }
}
