import { useState, useRef, useEffect, useCallback } from "react"
import { Link } from "react-router-dom"
import { ChevronLeft, ChevronRight } from "lucide-react"
import MovieCard from "@/components/features/MovieCard"
import type { Movie } from "@/types/movie"

interface MovieRowProps {
  title: string
  subtitle?: string
  movies: Movie[]
  viewAllLink?: string
}

export default function MovieRow({
  title,
  subtitle,
  movies,
  viewAllLink,
}: MovieRowProps) {
  const [rightmostVisibleIndex, setRightmostVisibleIndex] = useState(
    movies.length - 1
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
  }, [movies.length, updateScrollState])

  const scrollBy = (dir: "left" | "right") => {
    const c = scrollContainerRef.current
    if (!c) return
    c.scrollBy({ left: dir === "right" ? 640 : -640, behavior: "smooth" })
  }

  if (movies.length === 0) return null

  return (
    <section className="py-8">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        {/* Header */}
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-foreground md:text-2xl">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-sm text-muted-foreground">{subtitle}</p>
            )}
          </div>
          {viewAllLink && movies.length >= 4 && (
            <Link
              to={viewAllLink}
              className="flex items-center gap-1 text-sm font-medium text-primary transition-colors hover:text-primary/80"
            >
              Ver todo
              <ChevronRight className="h-4 w-4" />
            </Link>
          )}
        </div>

        {/* Scrollable Row with padding for hover expansion */}
        <div className="relative -mx-4 px-4 md:-mx-6 md:px-6">
          {/* Left gradient + arrow */}
          {canScrollLeft && (
            <div className="pointer-events-none absolute top-8 bottom-16 left-0 z-20 hidden items-center md:flex">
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

          {/* Right gradient + arrow */}
          {canScrollRight && (
            <div className="pointer-events-none absolute top-8 right-0 bottom-16 z-20 hidden items-center md:flex">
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
            className="scrollbar-hide flex gap-3 overflow-x-auto pt-8 pr-[60px] pb-16"
          >
            {movies.map((movie, index) => (
              <div key={movie.id} data-movie-card className="relative">
                <MovieCard
                  movie={movie}
                  mode="row"
                  index={index}
                  isRightmostVisible={index === rightmostVisibleIndex}
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
