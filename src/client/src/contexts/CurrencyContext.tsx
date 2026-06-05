import * as React from "react"
import type { Currency } from "@/types/currency"
import { CURRENCIES, convertPrice } from "@/data/currencies"
import { STORAGE_KEYS } from "@/lib/storage"

interface CurrencyContextState {
  currency: Currency
  currencies: Currency[]
  setCurrency: (code: string) => void
  convertFromGTQ: (amountGTQ: number) => number
  formatPrice: (amountGTQ: number) => string
}

const CurrencyContext = React.createContext<CurrencyContextState | undefined>(
  undefined
)

const CURRENCY_KEY = STORAGE_KEYS.CURRENCY

function loadCurrency(): Currency {
  try {
    const stored = localStorage.getItem(CURRENCY_KEY)
    if (stored) {
      const found = CURRENCIES.find((c) => c.code === stored)
      if (found) return found
    }
  } catch {
    // ignore
  }
  return CURRENCIES[0]
}

function saveCurrency(code: string) {
  localStorage.setItem(CURRENCY_KEY, code)
}

export function CurrencyProvider({ children }: { children: React.ReactNode }) {
  const [currency, setCurrencyState] = React.useState<Currency>(loadCurrency)

  const setCurrency = React.useCallback((code: string) => {
    const found = CURRENCIES.find((c) => c.code === code)
    if (found) {
      setCurrencyState(found)
      saveCurrency(code)
    }
  }, [])

  const convertFromGTQ = React.useCallback(
    (amountGTQ: number) => {
      return convertPrice(amountGTQ, "GTQ", currency.code)
    },
    [currency]
  )

  const formatPrice = React.useCallback(
    (amountGTQ: number) => {
      const converted = convertPrice(amountGTQ, "GTQ", currency.code)
      return `${currency.symbol}${converted.toFixed(2)}`
    },
    [currency]
  )

  const value = React.useMemo(
    () => ({
      currency,
      currencies: CURRENCIES,
      setCurrency,
      convertFromGTQ,
      formatPrice,
    }),
    [currency, setCurrency, convertFromGTQ, formatPrice]
  )

  return (
    <CurrencyContext.Provider value={value}>
      {children}
    </CurrencyContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useCurrency() {
  const context = React.useContext(CurrencyContext)
  if (context === undefined) {
    throw new Error("useCurrency must be used within a CurrencyProvider")
  }
  return context
}
