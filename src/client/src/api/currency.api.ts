import { API_ROUTES } from "@/api/config"
import { apiGet } from "@/api/client"

export interface MultipleRatesResponse {
  baseCurrency: string
  rates: Record<string, number>
  timestamp: number | { low: number; high: number; unsigned: boolean }
  fromCache: boolean
  isFallback: boolean
}

export interface ConvertAmountResponse {
  fromCurrency: string
  toCurrency: string
  originalAmount: number
  convertedAmount: number
  rate: number
  timestamp: number | { low: number; high: number; unsigned: boolean }
  fromCache: boolean
  isFallback: boolean
}

export function getExchangeRates(baseCurrency: string, targetCurrencies: string[]) {
  const params = new URLSearchParams({ targets: targetCurrencies.join(",") })
  return apiGet<MultipleRatesResponse>(
    `${API_ROUTES.fx.multipleRates}/${baseCurrency}?${params.toString()}`
  )
}

export function convertAmount(
  fromCurrency: string,
  toCurrency: string,
  amount: number
) {
  const params = new URLSearchParams({
    from: fromCurrency,
    to: toCurrency,
    amount: String(amount),
  })

  return apiGet<ConvertAmountResponse>(`${API_ROUTES.fx.convert}?${params.toString()}`)
}
