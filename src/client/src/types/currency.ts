export interface Currency {
  code: string
  symbol: string
  name: string
  country: string
  flag: string
}

export interface ExchangeRate {
  from: string
  to: string
  rate: number
}
