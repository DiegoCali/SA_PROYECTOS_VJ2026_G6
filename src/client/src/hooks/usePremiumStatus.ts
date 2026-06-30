import { useState, useEffect, useCallback } from "react"
import { getSubscriptionDetail } from "@/api/subscription.api"

let refreshVersion = 0
const listeners = new Set<() => void>()

export function clearPremiumCache() {
  refreshVersion++
  listeners.forEach((fn) => fn())
}

export function usePremiumStatus() {
  const [version, setVersion] = useState(refreshVersion)
  const [isPremium, setIsPremium] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const listener = () => setVersion(refreshVersion)
    listeners.add(listener)
    return () => { listeners.delete(listener) }
  }, [])

  const check = useCallback(async () => {
    setLoading(true)
    try {
      const d = await getSubscriptionDetail()
      setIsPremium(!!d.active && d.planNombre?.toLowerCase() === "premium")
    } catch {
      setIsPremium(false)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { check() }, [check, version])

  return { isPremium, loading }
}
