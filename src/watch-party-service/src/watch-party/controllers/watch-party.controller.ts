import { Controller } from '@nestjs/common';
import { GrpcMethod } from '@nestjs/microservices';
import { Observable } from 'rxjs';
import { WatchPartyService } from '../services/watch-party.service';
import { RoomEventsService } from '../services/room-events.service';
import { SubscriptionClientService } from '../services/subscription-client.service';
import { PlaybackState, RoomEvent } from '../entities/types';

interface CreateRoomRequest {
  userId: string;
  contentId: string;
}
interface JoinRoomRequest {
  code: string;
  userId: string;
}
interface UpdatePlaybackRequest {
  code: string;
  userId: string;
  isPlaying: boolean;
  currentTimeSec: number;
}
interface LeaveRequest {
  code: string;
  userId: string;
}

@Controller()
export class WatchPartyController {
  constructor(
    private readonly watchParty: WatchPartyService,
    private readonly events: RoomEventsService,
    private readonly subscriptions: SubscriptionClientService,
  ) {}

  @GrpcMethod('WatchPartyService', 'CreateRoom')
  async createRoom(
    data: CreateRoomRequest,
  ): Promise<{ ok: boolean; code?: string; message?: string }> {
    if (!data.contentId) {
      return { ok: false, message: 'contentId requerido' };
    }
    const isPremium = await this.subscriptions.isPremium(data.userId);
    if (!isPremium) {
      return {
        ok: false,
        message: 'Solo los usuarios Premium pueden iniciar una Watch Party',
      };
    }
    const room = await this.watchParty.createRoom(data.userId, data.contentId);
    return { ok: true, code: room.code };
  }

  @GrpcMethod('WatchPartyService', 'JoinRoom')
  async joinRoom(data: JoinRoomRequest): Promise<{
    ok: boolean;
    contentId?: string;
    playback?: PlaybackState;
    message?: string;
  }> {
    const code = data.code?.trim().toUpperCase();
    if (!code) {
      return { ok: false, message: 'Código requerido' };
    }
    const room = await this.watchParty.getRoom(code);
    if (!room) {
      return { ok: false, message: 'La sala no existe o ya finalizó' };
    }
    this.events.publish({
      type: 'member-joined',
      code,
      originUserId: data.userId,
    });
    return { ok: true, contentId: room.contentId, playback: room.playback };
  }

  @GrpcMethod('WatchPartyService', 'UpdatePlayback')
  async updatePlayback(
    data: UpdatePlaybackRequest,
  ): Promise<{ ok: boolean; message?: string }> {
    const room = await this.watchParty.getRoom(data.code);
    if (!room) return { ok: false, message: 'La sala no existe' };
    // Regla de negocio: solo el anfitrión controla la reproducción.
    if (room.hostUserId !== data.userId) {
      return {
        ok: false,
        message: 'Solo el anfitrión controla la reproducción',
      };
    }
    const playback: PlaybackState = {
      isPlaying: !!data.isPlaying,
      currentTimeSec: data.currentTimeSec,
      serverTimeMs: Date.now(),
    };
    await this.watchParty.updatePlayback(data.code, playback);
    this.events.publish({
      type: 'sync',
      code: data.code,
      originUserId: data.userId,
      playback,
    });
    return { ok: true };
  }

  @GrpcMethod('WatchPartyService', 'EndRoom')
  async endRoom(
    data: LeaveRequest,
  ): Promise<{ ok: boolean; message?: string }> {
    const room = await this.watchParty.getRoom(data.code);
    if (!room) return { ok: true };
    if (room.hostUserId !== data.userId) {
      return { ok: false, message: 'Solo el anfitrión puede terminar la sala' };
    }
    await this.watchParty.deleteRoom(data.code);
    this.events.publish({
      type: 'closed',
      code: data.code,
      originUserId: data.userId,
      reason: 'host_ended',
    });
    return { ok: true };
  }

  @GrpcMethod('WatchPartyService', 'LeaveRoom')
  async leaveRoom(
    data: LeaveRequest,
  ): Promise<{ ok: boolean; message?: string }> {
    const room = await this.watchParty.getRoom(data.code);
    if (!room) return { ok: true };
    if (room.hostUserId === data.userId) {
      // Se fue el anfitrión → cerrar la sala para todos.
      await this.watchParty.deleteRoom(data.code);
      this.events.publish({
        type: 'closed',
        code: data.code,
        originUserId: data.userId,
        reason: 'host_left',
      });
    } else {
      this.events.publish({
        type: 'member-left',
        code: data.code,
        originUserId: data.userId,
      });
    }
    return { ok: true };
  }

  @GrpcMethod('WatchPartyService', 'SubscribeEvents')
  subscribeEvents(): Observable<RoomEvent> {
    return this.events.stream();
  }
}
