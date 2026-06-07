import * as React from "react"
import type { WatchProgress } from "@/types/history"
import { useAuth } from "@/contexts/AuthContext"
import { getPlaybackProgress, saveProgress, listRecentHistory } from "@/api/history.api"

interface HistoryContextState {
  history: WatchProgress[]
  updateProgress: (
    movieId: string,
    progress: number,
    currentTimeSec: number,
    durationTotalSec: number,
    season?: number,
    episode?: number
  ) => void
  getProgress: (movieId: string) => WatchProgress | undefined
  getContinueWatching: () => WatchProgress[]
  clearHistory: () => void
  refreshHistory: () => void
}

const HistoryContext = React.createContext<HistoryContextState | undefined>(
  undefined
)

function apiProgressToLocal(
  perfilId: string,
  api: { contenidoId: string; episodioId?: string; progresoSegundos: number; duracionTotalSegundos: number; completado: boolean; ultimaReproduccionEn: string }
): WatchProgress {
  const duracion = api.duracionTotalSegundos || api.progresoSegundos
  const progressPct = duracion > 0 ? (api.progresoSegundos / duracion) * 100 : 0
  const result = {
    profileId: perfilId,
    movieId: api.contenidoId,
    progress: progressPct,
    currentTimeSec: api.progresoSegundos,
    duracionTotalSec: duracion,
    currentTimeMin: Math.floor(api.progresoSegundos / 60),
    episode: api.episodioId ? parseInt(api.episodioId, 10) : undefined,
    lastWatched: api.ultimaReproduccionEn,
    completed: api.completado,
  }
  console.log('[apiProgressToLocal] input:', JSON.stringify(api), 'output:', JSON.stringify(result))
  return result
}

export function HistoryProvider({ children }: { children: React.ReactNode }) {
  const { activeProfile } = useAuth()
  const [history, setHistory] = React.useState<WatchProgress[]>([])
  const loadingRef = React.useRef<Set<string>>(new Set())

  const fetchHistory = React.useCallback(async () => {
    if (!activeProfile) {
      console.log('[HistoryContext] No active profile, clearing history')
      setHistory([])
      return
    }
    console.log('[HistoryContext] Fetching history for profile:', activeProfile.id)
    try {
      const response = await listRecentHistory(50)
      console.log('[HistoryContext] listRecentHistory response:', JSON.stringify(response))
      const items: WatchProgress[] = (response.historial || []).map((h) => {
        const mapped = apiProgressToLocal(activeProfile.id, h)
        console.log('[HistoryContext] Mapped item:', JSON.stringify(mapped))
        return mapped
      })
      console.log('[HistoryContext] Setting history with', items.length, 'items')
      setHistory(items)
    } catch (err) {
      console.error('[HistoryContext] fetchHistory error:', err)
    }
  }, [activeProfile?.id, activeProfile])

  // Load history once when profile changes
  React.useEffect(() => {
    if (activeProfile) {
      void fetchHistory()
    } else {
      setHistory([])
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeProfile?.id])

  const fetchProgress = React.useCallback(
    async (movieId: string, episodioId?: string) => {
      const key = episodioId ? `${movieId}:${episodioId}` : movieId
      if (!activeProfile || loadingRef.current.has(key)) {
        return undefined
      }
      loadingRef.current.add(key)
      try {
        const point = await getPlaybackProgress(movieId, episodioId)
        const item = apiProgressToLocal(activeProfile.id, point)
        setHistory((prev) => {
          const existing = prev.findIndex(
            (h) => h.profileId === activeProfile.id && h.movieId === movieId && h.episode === episodioId
          )
          if (existing >= 0) {
            const updated = [...prev]
            updated[existing] = item
            return updated
          }
          return [...prev, item]
        })
        return item
      } catch {
        return undefined
      } finally {
        loadingRef.current.delete(key)
      }
    },
    [activeProfile]
  )

  const updateProgress = React.useCallback(
    (
      movieId: string,
      progress: number,
      currentTimeSec: number,
      durationTotalSec: number,
      season?: number,
      episode?: number
    ) => {
      if (!activeProfile) {
        console.warn('[HistoryContext] updateProgress: no activeProfile')
        return
      }
      console.log('[HistoryContext] updateProgress:', movieId, progress, currentTimeSec, 'duration:', durationTotalSec, episode)

      const episodioId = episode !== undefined ? String(episode) : undefined

      // Update local state immediately for responsive UI
      setHistory((prev) => {
        const existing = prev.findIndex(
          (h) => h.profileId === activeProfile.id && h.movieId === movieId && h.episode === episode
        )
        const prevDuration = existing >= 0 ? prev[existing].duracionTotalSec : 0
        // Use the real video duration from the player, not currentTimeSec
        const realDuration = durationTotalSec > 0 ? durationTotalSec : prevDuration
        const entry: WatchProgress = {
          profileId: activeProfile.id,
          movieId,
          progress: Math.min(100, Math.max(0, progress)),
          currentTimeSec: currentTimeSec,
          duracionTotalSec: realDuration,
          currentTimeMin: Math.floor(currentTimeSec / 60),
          episode,
          lastWatched: new Date().toISOString(),
          completed: progress >= 95,
        }
        if (existing >= 0) {
          const updated = [...prev]
          updated[existing] = entry
          return updated
        }
        return [...prev, entry]
      })

      // Sync to API in background (fire and forget) — send exact seconds and real duration
      saveProgress(movieId, Math.floor(currentTimeSec), durationTotalSec, progress >= 95, episodioId).catch(() => {
        // Silently fail if API is unavailable
      })
    },
    [activeProfile]
  )

  const getProgress = React.useCallback(
    (movieId: string) => {
      return history.find((h) => h.movieId === movieId)
    },
    [history]
  )

  const getContinueWatching = React.useCallback(() => {
    const result = history
      .filter((h) => !h.completed && (h.currentTimeSec > 0 || h.progress > 0))
      .sort(
        (a, b) =>
          new Date(b.lastWatched).getTime() - new Date(a.lastWatched).getTime()
      )
    console.log('[getContinueWatching] input history:', history.length, 'filtered:', result.length)
    return result
  }, [history])

  const clearHistory = React.useCallback(() => {
    if (!activeProfile) return
    setHistory([])
  }, [activeProfile])

  const value = React.useMemo(
    () => ({
      history,
      updateProgress,
      getProgress,
      getContinueWatching,
      clearHistory,
      refreshHistory: fetchHistory,
    }),
    [
      history,
      updateProgress,
      getProgress,
      getContinueWatching,
      clearHistory,
      fetchHistory,
    ]
  )

  return (
    <HistoryContext.Provider value={value}>{children}</HistoryContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useHistory() {
  const context = React.useContext(HistoryContext)
  if (context === undefined) {
    throw new Error("useHistory must be used within a HistoryProvider")
  }
  return context
}
