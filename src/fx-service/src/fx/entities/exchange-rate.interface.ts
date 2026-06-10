export interface ExchangeRateResult {
  fromCurrency: string;
  toCurrency: string;
  rate: number;
  timestamp: number;
  fromCache: boolean;
  isFallback: boolean;
}

export interface MultipleRatesResult {
  baseCurrency: string;
  rates: Record<string, number>;
  timestamp: number;
  fromCache: boolean;
  isFallback: boolean;
}

export interface ConvertAmountResult {
  fromCurrency: string;
  toCurrency: string;
  originalAmount: number;
  convertedAmount: number;
  rate: number;
  timestamp: number;
  fromCache: boolean;
  isFallback: boolean;
}
