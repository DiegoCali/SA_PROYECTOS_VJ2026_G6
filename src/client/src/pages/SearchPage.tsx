import { useEffect, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { Search } from "lucide-react"
import MovieCard from "@/components/features/MovieCard"
import { searchContent } from "@/api/catalog.api"
import type { Movie } from "@/types/movie"

export default function SearchPage() {
  const [searchParams] = useSearchParams()
  const q = searchParams.get("q") ?? ""
  const [results, setResults] = useState<Movie[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!q.trim()) {
      setResults([])
      return
    }

    let cancelled = false
    setLoading(true)

    searchContent({ q })
      .then((data) => {
        if (!cancelled) {
          setResults(data)
          setLoading(false)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setResults([])
          setLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [q])

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center pt-20">
        <p className="text-muted-foreground">Buscando...</p>
      </div>
    )
  }

  return (
    <div className="min-h-screen pt-20 pb-12">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <div className="mb-8">
          {q ? (
            <>
              <h1 className="text-3xl font-bold text-foreground md:text-4xl">
                Resultados para &ldquo;{q}&rdquo;
              </h1>
              <p className="mt-2 text-muted-foreground">
                {results.length === 0
                  ? "No se encontraron resultados"
                  : `${results.length} resultado${results.length !== 1 ? "s" : ""} encontrado${results.length !== 1 ? "s" : ""}`}
              </p>
            </>
          ) : (
            <>
              <h1 className="text-3xl font-bold text-foreground md:text-4xl">
                Buscar
              </h1>
              <p className="mt-2 text-muted-foreground">
                Escribe algo en la barra de busqueda para encontrar peliculas y series
              </p>
            </>
          )}
        </div>

        {q && results.length > 0 && (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {results.map((item) => (
              <MovieCard key={item.id} movie={item} mode="grid" />
            ))}
          </div>
        )}

        {q && !loading && results.length === 0 && (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
              <Search className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-semibold text-foreground">
              Sin resultados para &ldquo;{q}&rdquo;
            </h3>
            <p className="mt-1 text-muted-foreground">
              Intenta con otro termino de busqueda
            </p>
          </div>
        )}

        {!q && (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
              <Search className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-semibold text-foreground">
              Busca tu contenido favorito
            </h3>
            <p className="mt-1 text-muted-foreground">
              Encuentra peliculas y series usando la barra de busqueda
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
