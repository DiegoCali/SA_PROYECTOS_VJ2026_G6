import { Controller } from '@nestjs/common';
import { GrpcMethod } from '@nestjs/microservices';
import { FxService } from '../services/fx.service';

interface ExchangeRateRequest {
  fromCurrency: string;
  toCurrency: string;
}

interface MultipleRatesRequest {
  baseCurrency: string;
  targetCurrencies: string[];
}

interface ConvertAmountRequest {
  fromCurrency: string;
  toCurrency: string;
  amount: number;
}

@Controller()
export class FxController {
  constructor(private readonly fxService: FxService) {}

  @GrpcMethod('FXService', 'GetExchangeRate')
  async getExchangeRate(request: ExchangeRateRequest) {
    const base = (request.fromCurrency || '').toUpperCase();
    const target = (request.toCurrency || '').toUpperCase();

    if (!base || !target) {
      throw new Error('Se requieren from_currency y to_currency');
    }

    const result = await this.fxService.convert(base, target);

    return {
      fromCurrency: result.fromCurrency,
      toCurrency: result.toCurrency,
      rate: result.rate,
      timestamp: result.timestamp,
      fromCache: result.fromCache,
      isFallback: result.isFallback,
    };
  }

  @GrpcMethod('FXService', 'GetMultipleRates')
  async getMultipleRates(request: MultipleRatesRequest) {
    const base = (request.baseCurrency || '').toUpperCase();
    const targets = (request.targetCurrencies || []).map((c) => c.toUpperCase());

    if (!base || targets.length === 0) {
      throw new Error('Se requieren base_currency y al menos una target');
    }

    const result = await this.fxService.convertMany(base, targets);

    return {
      baseCurrency: result.baseCurrency,
      rates: result.rates,
      timestamp: result.timestamp,
      fromCache: result.fromCache,
      isFallback: result.isFallback,
    };
  }

  @GrpcMethod('FXService', 'ConvertAmount')
  async convertAmount(request: ConvertAmountRequest) {
    const base = (request.fromCurrency || '').toUpperCase();
    const target = (request.toCurrency || '').toUpperCase();
    const amount = request.amount;

    if (!base || !target) {
      throw new Error('Se requieren from_currency y to_currency');
    }

    if (!amount || amount <= 0) {
      throw new Error('Se requiere amount mayor a 0');
    }

    const result = await this.fxService.convertAmount(base, target, amount);

    return {
      fromCurrency: result.fromCurrency,
      toCurrency: result.toCurrency,
      originalAmount: result.originalAmount,
      convertedAmount: result.convertedAmount,
      rate: result.rate,
      timestamp: result.timestamp,
      fromCache: result.fromCache,
      isFallback: result.isFallback,
    };
  }
}
