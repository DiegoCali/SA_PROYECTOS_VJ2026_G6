import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { Play } from "lucide-react"
import { getMovieById } from "@/api/movies.api"
import { useHistory } from "@/contexts/HistoryContext"
import type { Movie } from "@/types/movie"

function formatWatchTime(secs: number): string {
  if (!secs) return "0s"
  const m = Math.floor(secs / 60)
  const s = secs % 60
  if (m > 0 && s > 0) return `${m}min ${s}s`
  if (m > 0) return `${m}min`
  return `${s}s`
}

export default function ContinueWatchingRow() {
  const { history } = useHistory()
  const [movies, setMovies] = useState<{ movie: Movie; wp: { movieId: string; progress: number; season?: number; episode?: number; currentTimeSec: number } }[]>([])

  useEffect(() => {
    console.log('[ContinueWatchingRow] history:', JSON.stringify(history))
    const continueWatching = history
      .filter((h) => (h.currentTimeSec > 0 || h.progress > 0) && !h.completed && h.progress < 95)
      .sort(
        (a, b) =>
          new Date(b.lastWatched).getTime() - new Date(a.lastWatched).getTime()
      )

    console.log('[ContinueWatchingRow] continueWatching count:', continueWatching.length, JSON.stringify(continueWatching))
    if (continueWatching.length === 0) {
      setMovies([])
      return
    }

    const fetchMovies = async () => {
      const results = await Promise.all(
        continueWatching.map(async (wp) => {
          const movie = await getMovieById(wp.movieId)
          if (!movie) return null
          return { movie, wp }
        })
      )
      setMovies(results.filter(Boolean) as typeof movies)
    }
    void fetchMovies()
  }, [history])

  if (movies.length === 0) return null

  return (
    <section className="py-6">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <h2 className="mb-4 text-xl font-bold text-foreground md:text-2xl">
          Seguir Viendo
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {movies.map(({ movie, wp }) => {
            const progress = wp.progress ?? 0
            const timeInfo = wp.season
              ? `S${wp.season}:E${wp.episode} - ${formatWatchTime(wp.currentTimeSec)}`
              : wp.episode
                ? `Ep. ${wp.episode} - ${formatWatchTime(wp.currentTimeSec)}`
                : formatWatchTime(wp.currentTimeSec)

            return (
              <Link
                key={movie.id}
                to={`/ver/${movie.id}`}
                className="group relative overflow-hidden rounded-lg bg-card transition-all hover:scale-[1.02] hover:shadow-xl"
              >
                <div className="relative aspect-video w-full overflow-hidden">
                  <img
                    src={movie.backdrop}
                    alt={movie.title}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 flex items-center justify-center bg-black/0 transition-colors group-hover:bg-black/60">
                    <div className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-white bg-black/50 opacity-0 transition-opacity group-hover:opacity-100">
                      <Play className="h-7 w-7 fill-white text-white" />
                    </div>
                  </div>
                </div>

                {/* Progress bar - always visible */}
                <div className="h-1 w-full bg-gray-700">
                  <div
                    className="h-full bg-primary transition-all"
                    style={{ width: `${progress}%` }}
                  />
                </div>

                <div className="p-3">
                  <h3 className="line-clamp-1 text-sm font-semibold text-foreground">
                    {movie.title}
                  </h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {timeInfo}
                  </p>
                  <p className="mt-0.5 text-xs text-primary">
                    {Math.round(progress)}% completado
                  </p>
                </div>
              </Link>
            )
          })}
        </div>
      </div>
    </section>
  )
}
