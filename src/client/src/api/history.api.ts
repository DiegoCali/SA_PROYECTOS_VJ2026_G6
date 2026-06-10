import { API_ROUTES } from "@/api/config"
import { apiGet, apiPost } from "@/api/client"

export interface PlaybackPoint {
  contenidoId: string
  episodioId?: string
  progresoSegundos: number
  duracionTotalSegundos: number
  completado: boolean
  ultimaReproduccionEn: string
}

export interface PlaybackSummary {
  contenidoId: string
  episodioId?: string
  progresoSegundos: number
  duracionTotalSegundos: number
  completado: boolean
  ultimaReproduccionEn: string
}

export interface ListRecentHistoryResponse {
  historial: PlaybackSummary[]
}

export interface SaveProgressResponse {
  success: boolean
  id: string
}

function mapPlaybackPoint(raw: any): PlaybackPoint {
  return {
    contenidoId: raw.contenido_id || raw.contenidoId,
    episodioId: raw.episodio_id || raw.episodioId,
    progresoSegundos: raw.progreso_segundos ?? raw.progresoSegundos,
    duracionTotalSegundos: raw.duracion_total_segundos ?? raw.duracionTotalSegundos,
    completado: raw.completado,
    ultimaReproduccionEn: raw.ultima_reproduccion_en || raw.ultimaReproduccionEn,
  }
}

export function getPlaybackProgress(contentId: string, episodioId?: string) {
  console.log('[history.api] getPlaybackProgress:', contentId, episodioId)
  const params = episodioId ? new URLSearchParams({ episodioId }) : undefined
  const query = params ? `?${params.toString()}` : ""
  return apiGet<any>(`${API_ROUTES.history.progress(contentId)}${query}`)
    .then(res => mapPlaybackPoint(res))
}

export function listRecentHistory(limit: number = 20) {
  console.log('[history.api] listRecentHistory: limit=' + limit)
  return apiGet<any>(`${API_ROUTES.history.recent}?limit=${limit}`)
    .then(res => {
      console.log('[history.api] listRecentHistory response:', JSON.stringify(res))
      const mapped = {
        historial: (res.historial || []).map(mapPlaybackPoint),
      }
      console.log('[history.api] listRecentHistory mapped:', JSON.stringify(mapped))
      return mapped
    })
}

export function saveProgress(
  contentId: string,
  progresoSegundos: number,
  duracionTotalSegundos: number,
  completado: boolean,
  episodioId?: string,
) {
  console.log('[history.api] saveProgress:', contentId, progresoSegundos, duracionTotalSegundos, completado, episodioId)
  const params = episodioId ? new URLSearchParams({ episodioId }) : undefined
  const query = params ? `?${params.toString()}` : ""
  return apiPost<SaveProgressResponse>(
    `${API_ROUTES.history.progress(contentId)}${query}`,
    { progresoSegundos, duracionTotalSegundos, completado },
  )
}
