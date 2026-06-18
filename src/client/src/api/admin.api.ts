import { apiGet, apiPost, apiPut, apiDelete } from "@/api/client"
import { buildApiUrl } from "@/api/config"
import { ApiError } from "@/api/client"

export interface CatalogContent {
  id: string
  titulo: string
  sinopsis: string
  tipo_contenido: string
  anio_estreno: number
  duracion_minutos: number
  clasificacion_edad: string
  url_poster: string
  url_backdrop?: string
  url_video?: string
  generos: string[]
  estado_publicacion: string
  fecha_estreno_disponible: string | null
  publicado_en: string | null
  creado_en: string
  actualizado_en: string
  eliminado_en: string | null
  reparto?: { id: string; nombre: string; rol_nombre: string; personaje_nombre: string }[]
  temporadas?: {
    id: string
    numero_temporada: number
    titulo: string
    anio_estreno: number
    episodios?: { id: string; numero_episodio: number; titulo: string; sinopsis: string; url_video?: string }[]
  }[]
}

export interface AuditLogEntry {
  id: string
  tabla_afectada: string
  contenido_id: string
  usuario_admin_id: string
  usuario_admin_nombre?: string
  accion: string
  estado_anterior: string
  estado_nuevo: string
  resumen_cambios: string
  creado_en: string
}

export async function listAllContent(page = 1, limit = 50, estadoPublicacion?: string) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) })
  if (estadoPublicacion) params.set("estado_publicacion", estadoPublicacion)
  return apiGet<{ success: boolean; total: number; data: CatalogContent[]; error_message?: string }>(
    `/api/admin/content?${params}`
  )
}

export async function createContent(data: {
  titulo: string
  sinopsis: string
  tipo_contenido: string
  anio_estreno: number
  duracion_minutos: number
  clasificacion_edad: string
  url_poster: string
  url_backdrop?: string
  url_video?: string
  generos: string[]
}) {
  return apiPost<{ success: boolean; data: CatalogContent; error_message?: string }>(
    "/api/admin/content", data
  )
}

export type MediaKind = "poster" | "backdrop" | "video"

export async function uploadMedia(file: File, kind: MediaKind): Promise<{ url: string }> {
  const form = new FormData()
  form.append("file", file)
  form.append("kind", kind)

  const res = await fetch(buildApiUrl("/api/admin/upload"), {
    method: "POST",
    credentials: "include",
    body: form,
  })

  if (!res.ok) {
    let message = `API ${res.status}: /api/admin/upload`
    try {
      const data = (await res.json()) as { message?: string; error?: string }
      message = data.message || data.error || message
    } catch {
      // Ignore non-JSON error bodies.
    }
    throw new ApiError(res.status, message)
  }

  const data = (await res.json()) as { success: boolean; url: string; error_message?: string }
  if (!data.success || !data.url) {
    throw new ApiError(res.status, data.error_message || "No se pudo subir el archivo")
  }
  return { url: data.url }
}

export async function updateContent(id: string, data: Record<string, unknown>) {
  return apiPut<{ success: boolean; data: CatalogContent; error_message?: string }>(
    `/api/admin/content/${id}`, data
  )
}

export async function deleteContent(id: string) {
  return apiDelete<{ success: boolean; error_message?: string }>(
    `/api/admin/content/${id}`
  )
}

export async function scheduleContent(id: string, fechaEstreno: string) {
  return apiPost<{ success: boolean; data: CatalogContent; error_message?: string }>(
    `/api/admin/content/${id}/schedule`, { fecha_estreno_disponible: fechaEstreno }
  )
}

export async function publishScheduledContent(contentId?: string) {
  return apiPost<{ success: boolean; error_message?: string }>(
    "/api/admin/content/publish-scheduled", contentId ? { id: contentId } : {}
  )
}

export async function saveSeriesEpisodes(contentId: string, temporadas: Array<{
  numero_temporada: number
  titulo?: string
  anio_estreno?: number
  episodios: Array<{ numero_episodio: number; titulo?: string; sinopsis?: string; url_video?: string }>
}>) {
  return apiPost<{ success: boolean; error_message?: string }>(
    `/api/admin/content/${contentId}/episodes`, { temporadas }
  )
}

export async function getAuditLog(params: {
  contenido_id?: string
  accion?: string
  desde?: string
  hasta?: string
  page?: number
  limit?: number
}) {
  const qs = new URLSearchParams()
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== "") qs.set(k, String(v))
  })
  return apiGet<{ success: boolean; data: AuditLogEntry[]; total: number; error_message?: string }>(
    `/api/admin/audit?${qs}`
  )
}

export interface AuthAuditEntry {
  id: string
  timestamp: string
  accion: string
  usuario_id: string
  usuario_nombre?: string
  detalle: string
}

export async function getAuthAuditLog(params: {
  accion?: string
  desde?: string
  hasta?: string
  page?: number
  limit?: number
}) {
  const qs = new URLSearchParams()
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== "") qs.set(k, String(v))
  })
  return apiGet<{ success: boolean; data: AuthAuditEntry[]; total: number; error_message?: string }>(
    `/api/admin/audit/auth?${qs}`
  )
}

export interface SubscriptionAuditEntry {
  id: string
  timestamp: string
  accion: string
  suscripcion_id: string
  usuario_id: string
  usuario_nombre?: string
  estado_anterior: string
  estado_nuevo: string
  detalle: string
}

export async function getSubscriptionAuditLog(params: {
  accion?: string
  desde?: string
  hasta?: string
  page?: number
  limit?: number
}) {
  const qs = new URLSearchParams()
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== "") qs.set(k, String(v))
  })
  return apiGet<{ success: boolean; data: SubscriptionAuditEntry[]; total: number; error_message?: string }>(
    `/api/admin/audit/subscription?${qs}`
  )
}
