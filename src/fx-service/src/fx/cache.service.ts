import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { CacheEntry, CacheLookupResult } from '../interfaces/cache-entry.interface';

const PREFIX = 'rates';
const BACKUP = 'backup';

@Injectable()
export class CacheService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(CacheService.name);
  private client: Redis;
  private readonly shortTtl: number;
  private readonly longTtl: number;

  constructor(private readonly configService: ConfigService) {
    this.shortTtl = this.configService.get<number>('cache.ttl');
    this.longTtl = this.configService.get<number>('cache.fallbackTtl');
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

  private hashKey(prefix: string, base: string): string {
    return `${prefix}:${base}`;
  }

  private pack(base: string, target: string, rate: number, ts: number): string {
    return JSON.stringify({ base, target, rate, ts });
  }

  private unpack(raw: string, isBackup = false): CacheLookupResult | null {
    if (!raw) return null;
    const data: CacheEntry = JSON.parse(raw);
    return { ...data, cached: true, isBackup };
  }

  async lookup(base: string, target: string): Promise<CacheLookupResult | null> {
    try {
      const raw = await this.client.hget(this.hashKey(PREFIX, base), target);
      if (raw) {
        this.logger.debug(`HIT ${base}->${target}`);
        return this.unpack(raw);
      }
      this.logger.debug(`MISS ${base}->${target}`);
      return null;
    } catch (err: any) {
      this.logger.error(`Error leyendo cache: ${err.message}`);
      return null;
    }
  }

  async lookupBackup(base: string, target: string): Promise<CacheLookupResult | null> {
    try {
      const raw = await this.client.hget(this.hashKey(BACKUP, base), target);
      if (raw) {
        this.logger.warn(`Usando respaldo para ${base}->${target}`);
        return this.unpack(raw, true);
      }
      return null;
    } catch (err: any) {
      this.logger.error(`Error leyendo backup: ${err.message}`);
      return null;
    }
  }

  async lookupBatch(
    base: string,
    targets: string[],
  ): Promise<{ found: Record<string, CacheLookupResult>; missing: string[] }> {
    const found: Record<string, CacheLookupResult> = {};
    const missing: string[] = [];

    for (const target of targets) {
      const result = await this.lookup(base, target);
      if (result) {
        found[target] = result;
      } else {
        missing.push(target);
      }
    }

    return { found, missing };
  }

  async lookupBackupBatch(
    base: string,
    targets: string[],
  ): Promise<Record<string, CacheLookupResult>> {
    const found: Record<string, CacheLookupResult> = {};

    for (const target of targets) {
      const result = await this.lookupBackup(base, target);
      if (result) {
        found[target] = result;
      }
    }

    return found;
  }

  async store(base: string, target: string, rate: number, ts: number): Promise<boolean> {
    try {
      const payload = this.pack(base, target, rate, ts);
      const mainKey = this.hashKey(PREFIX, base);
      const backupKey = this.hashKey(BACKUP, base);

      const pipe = this.client.pipeline();
      pipe.hset(mainKey, target, payload);
      pipe.expire(mainKey, this.shortTtl);
      pipe.hset(backupKey, target, payload);
      pipe.expire(backupKey, this.longTtl);
      await pipe.exec();

      this.logger.debug(`Almacenado ${base}->${target} (rate=${rate})`);
      return true;
    } catch (err: any) {
      this.logger.error(`Error almacenando en cache: ${err.message}`);
      return false;
    }
  }

  async storeBatch(base: string, ratesMap: Record<string, number>, ts: number): Promise<boolean> {
    try {
      const mainKey = this.hashKey(PREFIX, base);
      const backupKey = this.hashKey(BACKUP, base);

      const pipe = this.client.pipeline();
      for (const [target, rate] of Object.entries(ratesMap)) {
        const payload = this.pack(base, target, rate, ts);
        pipe.hset(mainKey, target, payload);
        pipe.hset(backupKey, target, payload);
      }
      pipe.expire(mainKey, this.shortTtl);
      pipe.expire(backupKey, this.longTtl);
      await pipe.exec();

      this.logger.debug(`Batch de ${Object.keys(ratesMap).length} tasas para ${base}`);
      return true;
    } catch (err: any) {
      this.logger.error(`Error en batch store: ${err.message}`);
      return false;
    }
  }
}
