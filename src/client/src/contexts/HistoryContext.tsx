import * as React from "react"
import type { WatchProgress } from "@/types/history"
import { useAuth } from "@/contexts/AuthContext"
import { STORAGE_KEYS } from "@/lib/storage"

interface HistoryContextState {
  history: WatchProgress[]
  updateProgress: (
    movieId: string,
    progress: number,
    currentTimeMin: number,
    season?: number,
    episode?: number
  ) => void
  getProgress: (movieId: string) => WatchProgress | undefined
  getContinueWatching: () => WatchProgress[]
  clearHistory: () => void
}

const HistoryContext = React.createContext<HistoryContextState | undefined>(
  undefined
)

const HISTORY_KEY = STORAGE_KEYS.HISTORY

function loadHistory(): WatchProgress[] {
  try {
    const stored = localStorage.getItem(HISTORY_KEY)
    if (stored) return JSON.parse(stored)
  } catch {
    // ignore
  }
  return []
}

function saveHistory(history: WatchProgress[]) {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history))
}

export function HistoryProvider({ children }: { children: React.ReactNode }) {
  const { activeProfile } = useAuth()
  const [history, setHistory] = React.useState<WatchProgress[]>(loadHistory)

  React.useEffect(() => {
    saveHistory(history)
  }, [history])

  const profileHistory = React.useMemo(
    () =>
      activeProfile
        ? history.filter((h) => h.profileId === activeProfile.id)
        : [],
    [history, activeProfile]
  )

  const updateProgress = React.useCallback(
    (
      movieId: string,
      progress: number,
      currentTimeMin: number,
      season?: number,
      episode?: number
    ) => {
      if (!activeProfile) return
      setHistory((prev) => {
        const existing = prev.findIndex(
          (h) => h.profileId === activeProfile.id && h.movieId === movieId
        )
        const entry: WatchProgress = {
          profileId: activeProfile.id,
          movieId,
          progress: Math.min(100, Math.max(0, progress)),
          currentTimeMin,
          season,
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
    },
    [activeProfile]
  )

  const getProgress = React.useCallback(
    (movieId: string) => {
      return profileHistory.find((h) => h.movieId === movieId)
    },
    [profileHistory]
  )

  const getContinueWatching = React.useCallback(() => {
    return profileHistory
      .filter((h) => h.progress > 0 && h.progress < 95)
      .sort(
        (a, b) =>
          new Date(b.lastWatched).getTime() - new Date(a.lastWatched).getTime()
      )
  }, [profileHistory])

  const clearHistory = React.useCallback(() => {
    if (!activeProfile) return
    setHistory((prev) => prev.filter((h) => h.profileId !== activeProfile.id))
  }, [activeProfile])

  const value = React.useMemo(
    () => ({
      history: profileHistory,
      updateProgress,
      getProgress,
      getContinueWatching,
      clearHistory,
    }),
    [
      profileHistory,
      updateProgress,
      getProgress,
      getContinueWatching,
      clearHistory,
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
