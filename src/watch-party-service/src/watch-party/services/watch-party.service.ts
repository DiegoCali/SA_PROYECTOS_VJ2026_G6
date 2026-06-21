import {
  Injectable,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { PlaybackState, Room } from '../entities/types';

const ROOM_KEY = (code: string) => `wp:room:${code}`;

/**
 * Estado de las salas de Watch Party en Redis (propio del servicio).
 * Claves `wp:room:{code}` con TTL. Aquí vive la regla de negocio de la sala.
 */
@Injectable()
export class WatchPartyService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(WatchPartyService.name);
  private client: Redis;
  private readonly ttlSeconds: number;

  constructor(private readonly configService: ConfigService) {
    this.ttlSeconds = this.configService.get<number>('room.ttlSeconds');
  }

  onModuleInit() {
    const host = this.configService.get<string>('redis.host');
    const port = this.configService.get<number>('redis.port');
    const db = this.configService.get<number>('redis.db');
    const password = this.configService.get<string>('redis.password');

    this.client = new Redis({
      host,
      port,
      db,
      password: password || undefined,
      connectTimeout: 3000,
      retryStrategy: (times) => Math.min(times * 50, 2000),
    });

    this.client.on('connect', () => {
      this.logger.log(`Redis conectado en ${host}:${port}`);
    });
    this.client.on('error', (err) => {
      this.logger.error(`Error Redis: ${err.message}`);
    });
  }

  onModuleDestroy() {
    this.client?.disconnect();
  }

  async createRoom(hostUserId: string, contentId: string): Promise<Room> {
    const code = await this.generateUniqueCode();
    const room: Room = {
      code,
      hostUserId,
      contentId,
      playback: {
        isPlaying: false,
        currentTimeSec: 0,
        serverTimeMs: Date.now(),
      },
    };
    await this.persist(room);
    this.logger.log(
      `Sala creada ${code} (host=${hostUserId}, content=${contentId})`,
    );
    return room;
  }

  async getRoom(code: string): Promise<Room | null> {
    const raw = await this.client.get(ROOM_KEY(code));
    return raw ? (JSON.parse(raw) as Room) : null;
  }

  async updatePlayback(
    code: string,
    playback: PlaybackState,
  ): Promise<Room | null> {
    const room = await this.getRoom(code);
    if (!room) return null;
    room.playback = playback;
    await this.persist(room);
    return room;
  }

  async deleteRoom(code: string): Promise<void> {
    await this.client.del(ROOM_KEY(code));
    this.logger.log(`Sala eliminada ${code}`);
  }

  private async persist(room: Room): Promise<void> {
    await this.client.set(
      ROOM_KEY(room.code),
      JSON.stringify(room),
      'EX',
      this.ttlSeconds,
    );
  }

  private async generateUniqueCode(): Promise<string> {
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = this.randomCode();
      if (!(await this.client.exists(ROOM_KEY(code)))) return code;
    }
    // Improbable: agrega entropía si hubo colisiones.
    return `${this.randomCode()}${this.randomCode()}`;
  }

  private randomCode(): string {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sin caracteres ambiguos
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    return code;
  }
}
