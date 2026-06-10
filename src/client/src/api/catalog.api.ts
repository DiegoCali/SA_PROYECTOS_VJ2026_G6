import { API_ROUTES } from "@/api/config"
import { apiGet } from "@/api/client"
import type { Movie } from "@/types/movie"

const BACKDROP_PLACEHOLDER =
  "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=1920&h=1080&fit=crop"

interface CatalogItem {
  id: string
  titulo: string
  sinopsis: string
  tipo_contenido: string
  anio_estreno: number
  duracion_minutos: number | null
  clasificacion_edad: string
  url_poster: string
  generos: string[]
  porcentaje_recomendacion?: number
}

interface SearchResponse {
  success: boolean
  total: number
  data: CatalogItem[]
}

interface GenresResponse {
  success: boolean
  data: { id: string; nombre: string }[]
}

interface FiltersResponse {
  generos: string[]
  anios: number[]
}

interface ContentDetailResponse {
  success: boolean
  data: CatalogItem & {
    reparto?: { id: string; nombre: string; rol_nombre: string; personaje_nombre: string }[]
    temporadas?: {
      id: string
      numero_temporada: number
      titulo: string
      anio_estreno: number
      episodios?: { id: string; numero_episodio: number; titulo: string; sinopsis: string }[]
    }[]
  }
}

export function mapContentToMovie(item: CatalogItem): Movie {
  return {
    id: item.id,
    title: item.titulo,
    year: item.anio_estreno,
    duration: item.duracion_minutos ? `${Math.floor(item.duracion_minutos / 60)}h ${item.duracion_minutos % 60}min` : "",
    poster: item.url_poster,
    backdrop: item.url_poster || BACKDROP_PLACEHOLDER,
    rating: item.porcentaje_recomendacion ? item.porcentaje_recomendacion / 20 : 0,
    votes: 0,
    genre: (item.generos || []).filter(Boolean).map((g) => g.toLowerCase().replace(/\s+/g, "-")),
    description: item.sinopsis,
    maturityRating: item.clasificacion_edad,
    type: item.tipo_contenido === "serie" ? "series" : "movie",
  }
}

export async function searchContent(params?: {
  q?: string
  tipo?: "pelicula" | "serie"
  genero?: string
  anio_desde?: number
  anio_hasta?: number
}): Promise<Movie[]> {
  const query = new URLSearchParams()
  if (params?.q) query.set("q", params.q)
  if (params?.tipo) query.set("tipo", params.tipo)
  if (params?.genero) query.set("genero", params.genero)
  if (params?.anio_desde) query.set("anio_desde", String(params.anio_desde))
  if (params?.anio_hasta) query.set("anio_hasta", String(params.anio_hasta))

  const url = query.toString() ? `${API_ROUTES.catalog.search}?${query.toString()}` : API_ROUTES.catalog.search
  const response = await apiGet<SearchResponse>(url)

  if (!response.success) return []
  return (response.data ?? []).map(mapContentToMovie)
}

export async function getGenres(): Promise<string[]> {
  const response = await apiGet<GenresResponse>(API_ROUTES.catalog.genres)
  if (!response.success) return []
  return (response.data ?? []).map((g) => g.nombre)
}

export async function getFilters(): Promise<{ generos: string[]; anios: number[] }> {
  return apiGet<FiltersResponse>(API_ROUTES.catalog.filters)
}

export async function getContentById(id: string): Promise<Movie | undefined> {
  const response = await apiGet<ContentDetailResponse>(API_ROUTES.catalog.detail(id))
  if (!response.success) return undefined
  return mapContentToMovie(response.data)
}

export async function getContentDetail(id: string): Promise<
  | {
      movie: Movie
      reparto?: { id: string; nombre: string; rol_nombre: string; personaje_nombre: string }[]
      temporadas?: {
        id: string
        numero_temporada: number
        titulo: string
        anio_estreno: number
        episodios?: { id: string; numero_episodio: number; titulo: string; sinopsis: string }[]
      }[]
    }
  | undefined
> {
  const response = await apiGet<ContentDetailResponse>(API_ROUTES.catalog.detail(id))
  if (!response.success) return undefined

  const { reparto, temporadas, ...item } = response.data
  return {
    movie: mapContentToMovie(item),
    reparto,
    temporadas,
  }
}
