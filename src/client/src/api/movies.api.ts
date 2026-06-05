import { ALL_MOVIES } from "@/data/movies"
import type { Movie } from "@/types/movie"

export function getMovies(): Movie[] {
  return ALL_MOVIES
}

export function getMovieById(id: number): Movie | undefined {
  return ALL_MOVIES.find((m) => m.id === id)
}

export function getMoviesByType(type: "movie" | "series"): Movie[] {
  return ALL_MOVIES.filter((m) => m.type === type)
}

export function getMoviesByGenre(genre: string): Movie[] {
  return ALL_MOVIES.filter((m) => m.genre.includes(genre))
}

export function getFeaturedMovies(): Movie[] {
  return ALL_MOVIES.filter((m) => [1, 4, 11, 3, 8, 10].includes(m.id))
}

export function getTrendingMovies(): Movie[] {
  return ALL_MOVIES.filter((m) => [11, 1, 6, 13, 4, 8].includes(m.id))
}

export function getNewReleases(): Movie[] {
  return ALL_MOVIES.filter((m) => m.year === 2024)
}

// When connecting to the API gateway, replace the above with:
// export async function getMovies(): Promise<Movie[]> {
//   return apiGet<Movie[]>("/movies")
// }
// export async function getMovieById(id: number): Promise<Movie | undefined> {
//   return apiGet<Movie>(`/movies/${id}`)
// }
// export async function getMoviesByType(type: "movie" | "series"): Promise<Movie[]> {
//   return apiGet<Movie[]>(`/movies?type=${type}`)
// }
