export interface EpisodeEntry {
  season: number
  episode: number
  title: string
  videoUrl: string
}

export interface Movie {
  id: string
  title: string
  year: number
  duration: string
  poster: string
  backdrop: string
  rating: number
  votes: number
  badge?: string
  genre: string[]
  description: string
  director?: string
  cast?: string[]
  maturityRating: string
  type: "movie" | "series"
  seasons?: number
  episodes?: number
  videoUrl?: string
  videoUrls?: Partial<Record<"1080p" | "720p" | "480p", string>>
  episodeList?: EpisodeEntry[]
  premiereDate?: string
}

export type Genre =
  | "accion"
  | "drama"
  | "comedia"
  | "terror"
  | "ciencia-ficcion"
  | "romance"
  | "animacion"
  | "documental"
  | "thriller"
  | "fantasia"

export const GENRE_LABELS: Record<Genre, string> = {
  accion: "Accion",
  drama: "Drama",
  comedia: "Comedia",
  terror: "Terror",
  "ciencia-ficcion": "Ciencia Ficcion",
  romance: "Romance",
  animacion: "Animacion",
  documental: "Documental",
  thriller: "Thriller",
  fantasia: "Fantasia",
}
