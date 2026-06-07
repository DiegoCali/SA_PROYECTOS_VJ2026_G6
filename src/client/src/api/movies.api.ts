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
  return results.filter((m) => m.year >= 2020).slice(0, 8)
}
