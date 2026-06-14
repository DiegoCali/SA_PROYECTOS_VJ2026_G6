import { searchContent, getContentById } from "@/api/catalog.api"
import type { Movie } from "@/types/movie"

export async function getMovies(): Promise<Movie[]> {
  return searchContent()
}

export async function getMovieById(id: string): Promise<Movie | undefined> {
  return getContentById(id)
}

export async function getMoviesByType(type: "movie" | "series"): Promise<Movie[]> {
  return searchContent({ tipo: type === "series" ? "serie" : "pelicula" })
}

export async function getMoviesByGenre(genre: string): Promise<Movie[]> {
  const genreMap: Record<string, string> = {
    accion: "Acción",
    drama: "Drama",
    comedia: "Comedia",
    terror: "Terror",
    "ciencia-ficcion": "Ciencia Ficción",
    romance: "Romance",
    animacion: "Animación",
    documental: "Documental",
    thriller: "Thriller",
    fantasia: "Fantasía",
  }
  return searchContent({ genero: genreMap[genre] || genre })
}

export async function getFeaturedMovies(): Promise<Movie[]> {
  const results = await searchContent()
  return results.slice(0, 6)
}

export async function getTrendingMovies(): Promise<Movie[]> {
  const results = await searchContent()
  return results.slice(0, 6)
}

export async function getNewReleases(): Promise<Movie[]> {
  const results = await searchContent()
  return [...results]
    .sort((a, b) => {
      if (a.premiereDate && b.premiereDate)
        return new Date(b.premiereDate).getTime() - new Date(a.premiereDate).getTime()
      if (a.premiereDate) return -1
      if (b.premiereDate) return 1
      return b.year - a.year
    })
    .slice(0, 8)
}
