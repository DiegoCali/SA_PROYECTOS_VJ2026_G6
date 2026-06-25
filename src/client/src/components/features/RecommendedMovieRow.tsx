import { useState, useRef, useEffect, useCallback } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import MovieCard from "@/components/features/MovieCard"
import type { Movie } from "@/types/movie"

interface RecommendedMovie {
  movie: Movie
  score: number
  reason: string
  matchingGenres: string[]
}

interface RecommendedMovieRowProps {
  title: string
  recommendations: RecommendedMovie[]
}

export default function RecommendedMovieRow({
  title,
  recommendations,
}: RecommendedMovieRowProps) {
  const [rightmostVisibleIndex, setRightmostVisibleIndex] = useState(
    recommendations.length - 1
  )
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(true)
  const scrollContainerRef = useRef<HTMLDivElement>(null)

  const updateScrollState = useCallback(() => {
    const c = scrollContainerRef.current
    if (!c) return
    setCanScrollLeft(c.scrollLeft > 4)
    setCanScrollRight(c.scrollLeft + c.clientWidth < c.scrollWidth - 4)
  }, [])

  useEffect(() => {
    const container = scrollContainerRef.current
    if (!container) return

    const updateRightmostVisible = () => {
      const containerRect = container.getBoundingClientRect()
      const containerRight = containerRect.right
      let rightmostIdx = 0
      const cards = container.querySelectorAll("[data-movie-card]")
      cards.forEach((card, idx) => {
        const cardRect = card.getBoundingClientRect()
        if (cardRect.right <= containerRight + 10) {
          rightmostIdx = idx
        }
      })
      setRightmostVisibleIndex(rightmostIdx)
      updateScrollState()
    }

    let rafId: number | null = null
    const throttled = () => {
      if (rafId !== null) return
      rafId = requestAnimationFrame(() => {
        updateRightmostVisible()
        rafId = null
      })
    }

    updateRightmostVisible()
    container.addEventListener("scroll", throttled)
    window.addEventListener("resize", throttled)

    return () => {
      container.removeEventListener("scroll", throttled)
      window.removeEventListener("resize", throttled)
      if (rafId !== null) cancelAnimationFrame(rafId)
    }
  }, [recommendations.length, updateScrollState])

  const scrollBy = (dir: "left" | "right") => {
    const c = scrollContainerRef.current
    if (!c) return
    c.scrollBy({ left: dir === "right" ? 640 : -640, behavior: "smooth" })
  }

  if (recommendations.length === 0) return null

  return (
    <section className="py-8">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <div className="mb-4">
          <h2 className="text-xl font-bold text-foreground md:text-2xl">
            {title}
          </h2>
          <p className="mt-1 max-w-3xl text-sm leading-5 text-muted-foreground">
            Sugerencias según tu historial, avance de reproducción y
            calificaciones recientes.
          </p>
        </div>

        <div className="relative -mx-4 px-4 md:-mx-6 md:px-6">
          {canScrollLeft && (
            <div className="pointer-events-none absolute top-8 left-0 z-20 hidden h-[170px] items-center md:flex">
              <div className="pointer-events-auto flex h-full w-16 items-center bg-gradient-to-r from-background via-background/70 to-transparent">
                <button
                  onClick={() => scrollBy("left")}
                  className="ml-1 flex h-9 w-9 items-center justify-center rounded-full bg-card text-foreground shadow-md ring-1 ring-border transition hover:scale-105 hover:bg-muted"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {canScrollRight && (
            <div className="pointer-events-none absolute top-8 right-0 z-20 hidden h-[170px] items-center md:flex">
              <div className="pointer-events-auto flex h-full w-16 items-center justify-end bg-gradient-to-l from-background via-background/70 to-transparent">
                <button
                  onClick={() => scrollBy("right")}
                  className="mr-1 flex h-9 w-9 items-center justify-center rounded-full bg-card text-foreground shadow-md ring-1 ring-border transition hover:scale-105 hover:bg-muted"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          <div
            ref={scrollContainerRef}
            className="scrollbar-hide flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 pt-8 pr-[60px] pb-8 md:scroll-px-6"
          >
            {recommendations.map((rec, index) => (
              <div
                key={rec.movie.id}
                data-movie-card
                className="w-[260px] min-w-0 flex-shrink-0 snap-start md:w-[280px] lg:w-[300px]"
              >
                <MovieCard
                  movie={rec.movie}
                  mode="row"
                  index={index}
                  isRightmostVisible={index === rightmostVisibleIndex}
                />
                <div className="mt-3 min-h-26 overflow-hidden rounded-lg border border-border bg-card/70 px-3 py-3">
                  <div className="mb-2 flex min-w-0 items-center justify-between gap-2">
                    <span className="shrink-0 whitespace-nowrap rounded-full bg-primary/15 px-2 py-1 text-[11px] font-semibold uppercase text-primary">
                      Afinidad {Math.max(1, Math.round(rec.score * 100))}%
                    </span>
                    <span className="min-w-0 truncate text-right text-[11px] text-muted-foreground">
                      Motor inteligente
                    </span>
                  </div>
                  <p className="line-clamp-2 text-sm leading-5 font-medium text-foreground">
                    {rec.reason}
                  </p>
                  {rec.matchingGenres.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {rec.matchingGenres.map((genre) => (
                        <span
                          key={`${rec.movie.id}-${genre}`}
                          className="rounded-full border border-border bg-background px-2 py-1 text-[11px] text-muted-foreground"
                        >
                          {genre}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
