import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as NestMicroservices from '@nestjs/microservices';
import { Observable, firstValueFrom, timeout } from 'rxjs';

type ClientGrpc = NestMicroservices.ClientGrpc;

interface ConvertAmountResponse {
  fromCurrency: string;
  toCurrency: string;
  originalAmount: number;
  convertedAmount: number;
  rate: number;
  timestamp: number;
  fromCache: boolean;
  isFallback: boolean;
}

interface FxServiceGrpc {
  convertAmount(request: { fromCurrency: string; toCurrency: string; amount: number }): Observable<ConvertAmountResponse>;
}

@Injectable()
export class FxClientService implements OnModuleInit {
  private readonly logger = new Logger(FxClientService.name);
  private fxGrpc?: FxServiceGrpc;

  constructor(
    @Inject('FX_SERVICE') private readonly client: ClientGrpc,
    private readonly configService: ConfigService,
  ) {}

  onModuleInit() {
    this.fxGrpc = this.client.getService<FxServiceGrpc>('FXService');
  }

  async convertAmount(from: string, to: string, amount: number): Promise<{ convertedAmount: number; rate: number; isFallback: boolean; fromCache: boolean }> {
    if (!this.configService.get<boolean>('fxService.enabled') || !this.fxGrpc) {
      return { convertedAmount: amount, rate: 1, isFallback: true, fromCache: false };
    }

    try {
      const result = await firstValueFrom(
        this.fxGrpc
          .convertAmount({ fromCurrency: from.toUpperCase(), toCurrency: to.toUpperCase(), amount })
          .pipe(timeout(5000)),
      );
      return { convertedAmount: result.convertedAmount, rate: result.rate, isFallback: result.isFallback, fromCache: result.fromCache };
    } catch (error) {
      this.logger.warn(`fx-service no disponible: ${(error as Error).message}. Usando precio original.`);
      return { convertedAmount: amount, rate: 1, isFallback: true, fromCache: false };
    }
  }
}
