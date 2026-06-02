import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { CacheService } from './cache.service';
import { ExchangeRateResult, MultipleRatesResult, ConvertAmountResult } from '../interfaces/exchange-rate.interface';

@Injectable()
export class FxService {
  private readonly logger = new Logger(FxService.name);
  private readonly apiUrl: string;
  private readonly timeout: number;

  constructor(
    private readonly configService: ConfigService,
    private readonly httpService: HttpService,
    private readonly cacheService: CacheService,
  ) {
    this.apiUrl = this.configService.get<string>('fxApi.baseUrl');
    this.timeout = this.configService.get<number>('fxApi.timeout');
  }

  private async fetchRates(base: string): Promise<{ rates: Record<string, number>; ts: number }> {
    const { data } = await firstValueFrom(
      this.httpService.get(`${this.apiUrl}/${base}`, { timeout: this.timeout }),
    );

    if (data.result !== 'success') {
      throw new Error(`API error: ${data['error-type'] || 'unknown'}`);
    }

    return {
      rates: data.rates || {},
      ts: data.time_last_update_unix || Math.floor(Date.now() / 1000),
    };
  }

  private formatSingle(
    base: string,
    target: string,
    rate: number,
    ts: number,
    cached = false,
    fallback = false,
  ): ExchangeRateResult {
    return {
      fromCurrency: base,
      toCurrency: target,
      rate,
      timestamp: ts,
      fromCache: cached,
      isFallback: fallback,
    };
  }

  private async useBackup(base: string, target: string): Promise<ExchangeRateResult | null> {
    const backup = await this.cacheService.lookupBackup(base, target);
    if (backup) {
      this.logger.warn(`Respaldo utilizado para ${base}->${target}`);
      return this.formatSingle(base, target, backup.rate, backup.ts, true, true);
    }
    return null;
  }

  async convert(base: string, target: string): Promise<ExchangeRateResult> {
    const upperBase = base.toUpperCase();
    const upperTarget = target.toUpperCase();

    const hit = await this.cacheService.lookup(upperBase, upperTarget);
    if (hit) {
      return this.formatSingle(upperBase, upperTarget, hit.rate, hit.ts, true);
    }

    try {
      this.logger.log(`Consultando API: ${upperBase} -> ${upperTarget}`);
      const { rates, ts } = await this.fetchRates(upperBase);

      if (!(upperTarget in rates)) {
        throw new Error(`Moneda ${upperTarget} no disponible en respuesta`);
      }

      const rate = rates[upperTarget];
      await this.cacheService.store(upperBase, upperTarget, rate, ts);
      return this.formatSingle(upperBase, upperTarget, rate, ts);
    } catch (err: any) {
      this.logger.error(`Fallo: ${err.message}`);
      const backup = await this.useBackup(upperBase, upperTarget);
      if (backup) return backup;
      throw new Error(`Sin tasa disponible para ${upperBase}->${upperTarget}`);
    }
  }

  async convertMany(base: string, targets: string[]): Promise<MultipleRatesResult> {
    const upperBase = base.toUpperCase();
    const upperTargets = targets.map((t) => t.toUpperCase());

    const { found: cachedRates, missing } = await this.cacheService.lookupBatch(
      upperBase,
      upperTargets,
    );

    if (missing.length === 0) {
      const rates: Record<string, number> = {};
      let latestTs = 0;
      for (const [target, entry] of Object.entries(cachedRates)) {
        rates[target] = entry.rate;
        if (entry.ts > latestTs) latestTs = entry.ts;
      }

      this.logger.log(`Batch desde cache: ${upperBase} -> ${upperTargets.join(', ')}`);
      return {
        baseCurrency: upperBase,
        rates,
        timestamp: latestTs,
        fromCache: true,
        isFallback: false,
      };
    }

    try {
      this.logger.log(`Consultando API (batch): ${upperBase} -> ${upperTargets.join(', ')}`);
      const { rates, ts } = await this.fetchRates(upperBase);

      const found: Record<string, number> = {};
      for (const t of upperTargets) {
        if (t in rates) {
          found[t] = rates[t];
        }
      }

      if (Object.keys(found).length === 0) {
        throw new Error('Ninguna moneda solicitada esta en la respuesta');
      }

      await this.cacheService.storeBatch(upperBase, found, ts);

      return {
        baseCurrency: upperBase,
        rates: found,
        timestamp: ts,
        fromCache: false,
        isFallback: false,
      };
    } catch (err: any) {
      this.logger.error(`Fallo API en batch: ${err.message}`);

      const backupRates = await this.cacheService.lookupBackupBatch(upperBase, upperTargets);
      if (Object.keys(backupRates).length > 0) {
        const rates: Record<string, number> = {};
        let latestTs = 0;
        for (const [target, entry] of Object.entries(backupRates)) {
          rates[target] = entry.rate;
          if (entry.ts > latestTs) latestTs = entry.ts;
        }

        this.logger.warn(`Batch desde respaldo: ${upperBase} -> ${Object.keys(rates).join(', ')}`);
        return {
          baseCurrency: upperBase,
          rates,
          timestamp: latestTs,
          fromCache: true,
          isFallback: true,
        };
      }

      throw err;
    }
  }

  async convertAmount(base: string, target: string, amount: number): Promise<ConvertAmountResult> {
    if (amount <= 0) {
      throw new Error('El monto debe ser mayor a 0');
    }

    const result = await this.convert(base, target);
    const convertedAmount = result.rate * amount;

    return {
      fromCurrency: result.fromCurrency,
      toCurrency: result.toCurrency,
      originalAmount: amount,
      convertedAmount,
      rate: result.rate,
      timestamp: result.timestamp,
      fromCache: result.fromCache,
      isFallback: result.isFallback,
    };
  }
}
