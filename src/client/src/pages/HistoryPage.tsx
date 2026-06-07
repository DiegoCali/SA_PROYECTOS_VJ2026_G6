import { useState, useMemo, useEffect, useRef } from "react"
import { Link } from "react-router-dom"
import { History, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { useHistory } from "@/contexts/HistoryContext"
import { useAuth } from "@/contexts/AuthContext"
import { getMovieById } from "@/api/movies.api"
import HistoryCard from "@/components/features/HistoryCard"
import type { Movie } from "@/types/movie"

type Filter = "todos" | "peliculas" | "series" | "completados"

const filters: { id: Filter; label: string }[] = [
  { id: "todos", label: "Todos" },
  { id: "peliculas", label: "Peliculas" },
  { id: "series", label: "Series" },
  { id: "completados", label: "Completados" },
]

export default function HistoryPage() {
  const { history, clearHistory } = useHistory()
  const { activeProfile } = useAuth()
  const [filter, setFilter] = useState<Filter>("todos")
  const [confirmClear, setConfirmClear] = useState(false)
  const [watched, setWatched] = useState<{ wp: { movieId: string; progress: number; season?: number; episode?: number; currentTimeMin: number; lastWatched: string; completed: boolean }; movie: Movie }[]>([])
  const [loading, setLoading] = useState(true)
  const clearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    const fetchWatched = async () => {
      console.log('[HistoryPage] history:', JSON.stringify(history))
      setLoading(true)
      const items = history
        .filter((h) => h.currentTimeSec > 0 || h.progress > 0 || h.completed)
        .sort(
          (a, b) =>
            new Date(b.lastWatched).getTime() - new Date(a.lastWatched).getTime()
        )

      console.log('[HistoryPage] filtered items:', items.length, JSON.stringify(items))

      const results = await Promise.all(
        items.map(async (h) => {
          const movie = await getMovieById(h.movieId)
          return movie ? { wp: h, movie } : null
        })
      )
      setWatched(results.filter(Boolean) as typeof watched)
      setLoading(false)
    }
    void fetchWatched()
  }, [history])

  const filtered = useMemo(() => {
    return watched.filter((item) => {
      if (filter === "peliculas") return item.movie.type === "movie"
      if (filter === "series") return item.movie.type === "series"
      if (filter === "completados") return item.wp.completed
      return true
    })
  }, [watched, filter])

  const handleClearClick = () => {
    if (confirmClear) return
    setConfirmClear(true)
    clearTimerRef.current = setTimeout(() => setConfirmClear(false), 3000)
  }

  const handleClearConfirm = () => {
    if (clearTimerRef.current) clearTimeout(clearTimerRef.current)
    clearHistory()
    setConfirmClear(false)
  }

  const handleClearCancel = () => {
    if (clearTimerRef.current) clearTimeout(clearTimerRef.current)
    setConfirmClear(false)
  }

  useEffect(() => {
    return () => {
      if (clearTimerRef.current) clearTimeout(clearTimerRef.current)
    }
  }, [])

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center pt-20">
        <p className="text-muted-foreground">Cargando historial...</p>
      </div>
    )
  }

  return (
    <div className="min-h-screen pt-20 pb-16">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-foreground md:text-4xl">
              Mi Historial
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {activeProfile?.name} · {watched.length}{" "}
              {watched.length === 1 ? "titulo" : "titulos"}
            </p>
          </div>

          {watched.length > 0 && (
            <div className="flex items-center gap-2">
              {confirmClear ? (
                <>
                  <span className="text-sm text-muted-foreground">
                    ¿Limpiar todo?
                  </span>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={handleClearConfirm}
                  >
                    Si, limpiar
                  </Button>
                  <Button size="sm" variant="ghost" onClick={handleClearCancel}>
                    Cancelar
                  </Button>
                </>
              ) : (
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-2 text-muted-foreground hover:text-red-500"
                  onClick={handleClearClick}
                >
                  <Trash2 className="h-4 w-4" />
                  Limpiar historial
                </Button>
              )}
            </div>
          )}
        </div>

        {watched.length > 0 && (
          <div className="mb-8 flex flex-wrap gap-2">
            {filters.map((f) => (
              <button
                key={f.id}
                onClick={() => setFilter(f.id)}
                className={cn(
                  "rounded-lg border px-4 py-1.5 text-sm font-medium transition-all",
                  filter === f.id
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border text-muted-foreground hover:border-primary/50 hover:text-foreground"
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        )}

        {filtered.length > 0 ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filtered.map((item) => (
              <HistoryCard
                key={item.movie.id}
                wp={item.wp}
                movie={item.movie}
              />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-muted">
              <History className="h-10 w-10 text-muted-foreground" />
            </div>
            <h2 className="text-xl font-semibold text-foreground">
              {filter === "todos"
                ? "No has visto nada todavia"
                : `No hay ${filters.find((f) => f.id === filter)?.label.toLowerCase()} en tu historial`}
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Aqui apareceran las peliculas y series que hayas reproducido
            </p>
            <Button asChild className="mt-6">
              <Link to="/catalogo">Explorar catalogo</Link>
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
