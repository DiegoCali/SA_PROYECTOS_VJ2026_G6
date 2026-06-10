import type { Currency, ExchangeRate } from "@/types/currency"

export const CURRENCIES: Currency[] = [
  {
    code: "GTQ",
    symbol: "Q",
    name: "Quetzal",
    country: "Guatemala",
    flag: "GT",
  },
  {
    code: "USD",
    symbol: "$",
    name: "Dolar",
    country: "Estados Unidos",
    flag: "US",
  },
  {
    code: "MXN",
    symbol: "$",
    name: "Peso Mexicano",
    country: "Mexico",
    flag: "MX",
  },
]

export const EXCHANGE_RATES: ExchangeRate[] = [
  { from: "GTQ", to: "USD", rate: 0.129 },
  { from: "GTQ", to: "MXN", rate: 2.22 },
  { from: "USD", to: "GTQ", rate: 7.75 },
  { from: "USD", to: "MXN", rate: 17.2 },
  { from: "MXN", to: "GTQ", rate: 0.45 },
  { from: "MXN", to: "USD", rate: 0.058 },
]

export function convertPrice(
  amount: number,
  fromCode: string,
  toCode: string
): number {
  if (fromCode === toCode) return amount
  const rate = EXCHANGE_RATES.find(
    (r) => r.from === fromCode && r.to === toCode
  )
  if (!rate) return amount
  return Math.round(amount * rate.rate * 100) / 100
}
