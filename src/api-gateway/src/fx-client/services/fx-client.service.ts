import { Injectable, OnModuleInit, Inject } from '@nestjs/common';
import * as NestMicroservices from '@nestjs/microservices';
import { Observable, firstValueFrom } from 'rxjs';

type ClientGrpc = NestMicroservices.ClientGrpc;

export interface ExchangeRateResponse {
  fromCurrency: string;
  toCurrency: string;
  rate: number;
  timestamp: number;
  fromCache: boolean;
  isFallback: boolean;
}

export interface MultipleRatesResponse {
  baseCurrency: string;
  rates: Record<string, number>;
  timestamp: number;
  fromCache: boolean;
  isFallback: boolean;
}

export interface ConvertAmountResponse {
  fromCurrency: string;
  toCurrency: string;
  originalAmount: number;
  convertedAmount: number;
  rate: number;
  timestamp: number;
  fromCache: boolean;
  isFallback: boolean;
}

interface FXServiceGrpc {
  getExchangeRate(request: {
    fromCurrency: string;
    toCurrency: string;
  }): Observable<ExchangeRateResponse>;
  getMultipleRates(request: {
    baseCurrency: string;
    targetCurrencies: string[];
  }): Observable<MultipleRatesResponse>;
  convertAmount(request: {
    fromCurrency: string;
    toCurrency: string;
    amount: number;
  }): Observable<ConvertAmountResponse>;
}

@Injectable()
export class FxClientService implements OnModuleInit {
  private fxServiceGrpc: FXServiceGrpc;

  constructor(@Inject('FX_SERVICE') private readonly client: ClientGrpc) {}

  onModuleInit() {
    this.fxServiceGrpc = this.client.getService<FXServiceGrpc>('FXService');
  }

  async getExchangeRate(
    from: string,
    to: string,
  ): Promise<ExchangeRateResponse> {
    return firstValueFrom(
      this.fxServiceGrpc.getExchangeRate({
        fromCurrency: from.toUpperCase(),
        toCurrency: to.toUpperCase(),
      }),
    );
  }

  async getMultipleRates(
    base: string,
    targets: string[],
  ): Promise<MultipleRatesResponse> {
    return firstValueFrom(
      this.fxServiceGrpc.getMultipleRates({
        baseCurrency: base.toUpperCase(),
        targetCurrencies: targets.map((t) => t.toUpperCase()),
      }),
    );
  }

  async convertAmount(
    from: string,
    to: string,
    amount: number,
  ): Promise<ConvertAmountResponse> {
    return firstValueFrom(
      this.fxServiceGrpc.convertAmount({
        fromCurrency: from.toUpperCase(),
        toCurrency: to.toUpperCase(),
        amount,
      }),
    );
  }
}
