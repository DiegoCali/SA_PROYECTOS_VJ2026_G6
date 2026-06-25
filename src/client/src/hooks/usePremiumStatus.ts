import { useState, useEffect } from "react"
import { getSubscriptionDetail } from "@/api/subscription.api"

let cachedPremium: boolean | null = null
let pendingPromise: Promise<boolean> | null = null

function fetchPremium(): Promise<boolean> {
  if (cachedPremium !== null) return Promise.resolve(cachedPremium)
  if (!pendingPromise) {
    pendingPromise = getSubscriptionDetail()
      .then((d) => {
        const value = !!d.active && d.planNombre?.toLowerCase() === "premium"
        cachedPremium = value
        return value
      })
      .catch(() => {
        cachedPremium = false
        return false
      })
  }
  return pendingPromise
}

export function usePremiumStatus() {
  const [isPremium, setIsPremium] = useState<boolean | null>(cachedPremium)
  const [loading, setLoading] = useState(cachedPremium === null)

  useEffect(() => {
    if (cachedPremium !== null) {
      setIsPremium(cachedPremium)
      setLoading(false)
      return
    }
    fetchPremium().then((value) => {
      setIsPremium(value)
      setLoading(false)
    })
  }, [])

  return { isPremium: isPremium ?? false, loading }
}
