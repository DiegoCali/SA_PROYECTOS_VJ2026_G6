import { useState, useEffect, useMemo } from "react"
import { Search } from "lucide-react"
import MovieCard from "@/components/features/MovieCard"
import ContentFiltersBar from "@/components/features/ContentFiltersBar"
import { getMoviesByGenre } from "@/api/movies.api"
import type { Genre, Movie } from "@/types/movie"

const genres: Genre[] = [
  "accion",
  "drama",
  "comedia",
  "terror",
  "ciencia-ficcion",
  "romance",
  "animacion",
  "documental",
  "thriller",
  "fantasia",
]

const sortOptions = [
  { value: "popular", label: "Más Popular" },
  { value: "newest", label: "Más Reciente" },
  { value: "rating", label: "Mejor Valorada" },
  { value: "title", label: "A–Z" },
]

export default function MoviesPage() {
  const [genreFilter, setGenreFilter] = useState("")
  const [sortBy, setSortBy] = useState("popular")
  const [movies, setMovies] = useState<Movie[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchMovies = async () => {
      setLoading(true)
      try {
        const results = genreFilter
          ? await getMoviesByGenre(genreFilter)
          : (await import("@/api/movies.api")).getMoviesByType("movie")
        setMovies(Array.isArray(results) ? results : [])
      } catch {
        setMovies([])
      }
      setLoading(false)
    }
    void fetchMovies()
  }, [genreFilter])

  const filteredMovies = useMemo(() => {
    if (!Array.isArray(movies)) return []
    let result = [...movies]

    switch (sortBy) {
      case "newest":
        result = result.sort((a, b) => b.year - a.year)
        break
      case "rating":
        result = result.sort((a, b) => b.rating - a.rating)
        break
      case "title":
        result = result.sort((a, b) => a.title.localeCompare(b.title))
        break
      default:
        result = result.sort((a, b) => b.votes - a.votes)
    }

    return result
  }, [movies, sortBy])

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center pt-20">
        <p className="text-muted-foreground">Cargando peliculas...</p>
      </div>
    )
  }

  return (
    <div className="min-h-screen pt-20 pb-12">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground md:text-4xl">
            Peliculas
          </h1>
          <p className="mt-2 text-muted-foreground">
            Explora nuestra coleccion completa de peliculas
          </p>
        </div>

        <ContentFiltersBar
          genreFilter={genreFilter}
          setGenreFilter={setGenreFilter}
          sortBy={sortBy}
          setSortBy={setSortBy}
          genres={genres}
          sortOptions={sortOptions}
        />

        {filteredMovies.length > 0 ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredMovies.map((movie) => (
              <MovieCard key={movie.id} movie={movie} mode="grid" />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
              <Search className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-semibold text-foreground">
              No se encontraron peliculas
            </h3>
            <p className="mt-1 text-muted-foreground">
              Intenta ajustar los filtros de busqueda
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
