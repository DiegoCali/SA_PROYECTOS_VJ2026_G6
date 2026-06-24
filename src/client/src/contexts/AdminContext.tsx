import { createContext, useContext, useState, useMemo, useEffect, useCallback } from "react"
import type { Genre, Movie } from "@/types/movie"
import { GENRE_LABELS } from "@/types/movie"
import {
  listAllContent as apiListAllContent,
  createContent as apiCreateContent,
  updateContent as apiUpdateContent,
  deleteContent as apiDeleteContent,
  scheduleContent as apiScheduleContent,
  getAuditLog as apiGetAuditLog,
  getAuthAuditLog as apiGetAuthAuditLog,
  getSubscriptionAuditLog as apiGetSubscriptionAuditLog,
  publishScheduledContent as apiPublishScheduled,
  saveSeriesEpisodes as apiSaveSeriesEpisodes,
  type CatalogContent,
  type AuditLogEntry,
  type AuthAuditEntry,
  type SubscriptionAuditEntry,
} from "@/api/admin.api"

// ─── Types ────────────────────────────────────────────────────────────────────

export type AuditAction =
  | "CREAR_PELICULA"
  | "EDITAR_PELICULA"
  | "ELIMINAR_PELICULA"
  | "CREAR_SERIE"
  | "EDITAR_SERIE"
  | "ELIMINAR_SERIE"
  | "PROGRAMAR_ESTRENO"
  | "EDITAR_ESTRENO"
  | "ELIMINAR_ESTRENO"

export type AuthAuditAction =
  | "REGISTRO_USUARIO"
  | "CAMBIO_CREDENCIALES"
  | "CAMBIO_ROL"
  | "SESION"
  | "PERFIL"

export type SubscriptionAuditAction =
  | "CREATE"
  | "CHANGE_PLAN"
  | "CANCEL"
  | "EXPIRE"
  | "REACTIVATE"

export interface ScheduledPremiere {
  id: string
  movieId: string
  title: string
  premiereDate: string
  premiereTime: string
  status: "scheduled" | "live" | "passed"
}

export interface AuditEntry {
  id: string
  timestamp: string
  action: AuditAction
  tableAffected: string
  entityId: string
  entityTitle: string
  user: string
  previousState?: string
  newState?: string
  details?: string
}

export interface AuthAuditEntryMapped {
  id: string
  timestamp: string
  action: AuthAuditAction
  usuarioId: string
  usuarioNombre: string
  detalle: string
}

export interface SubscriptionAuditEntryMapped {
  id: string
  timestamp: string
  action: SubscriptionAuditAction
  subscriptionId: string
  usuarioId: string
  usuarioNombre: string
  estadoAnterior: string
  estadoNuevo: string
  detalle: string
}

// ─── Mapping helpers ──────────────────────────────────────────────────────────

const BACKEND_GENRE_LABELS: Record<string, string> = {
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

type LocalMovieFields = Pick<
  Movie,
  "director" | "badge" | "cast" | "seasons" | "episodes" | "episodeList"
>

const ADMIN_CONTENT_EXTRAS_KEY = "quetxal-admin-content-extras"

const FRONTEND_GENRE_KEYS = Object.keys(GENRE_LABELS) as Genre[]
const GENRE_KEY_BY_LABEL = Object.entries(GENRE_LABELS).reduce<Record<string, Genre>>(
  (acc, [key, label]) => {
    acc[normalizeGenreText(label)] = key as Genre
    return acc
  },
  {}
)

function normalizeGenreText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
}

function normalizeRoleText(value?: string) {
  return (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
}

function mapGenreToFrontend(genre: string): Genre | string {
  const normalized = normalizeGenreText(genre)
  if (FRONTEND_GENRE_KEYS.includes(normalized as Genre)) return normalized as Genre
  return GENRE_KEY_BY_LABEL[normalized] ?? genre
}

function mapGenreToBackend(genre: string) {
  const normalized = mapGenreToFrontend(genre)
  return BACKEND_GENRE_LABELS[normalized] ?? genre
}

function getLocalMovieExtras(): Record<string, Partial<LocalMovieFields>> {
  if (typeof window === "undefined") return {}
  try {
    return JSON.parse(localStorage.getItem(ADMIN_CONTENT_EXTRAS_KEY) || "{}")
  } catch {
    return {}
  }
}

function saveLocalMovieExtras(id: string, data: Omit<Movie, "id">) {
  if (typeof window === "undefined") return
  const extras = getLocalMovieExtras()
  extras[id] = {
    director: data.director,
    badge: data.badge,
    cast: data.cast,
    seasons: data.seasons,
    episodes: data.episodes,
    episodeList: data.episodeList,
  }
  localStorage.setItem(ADMIN_CONTENT_EXTRAS_KEY, JSON.stringify(extras))
}

function deleteLocalMovieExtras(id: string) {
  if (typeof window === "undefined") return
  const extras = getLocalMovieExtras()
  delete extras[id]
  localStorage.setItem(ADMIN_CONTENT_EXTRAS_KEY, JSON.stringify(extras))
}

function mergeLocalFields(movie: Movie, existing?: Movie | null): Movie {
  const localExtras = getLocalMovieExtras()[movie.id] ?? {}
  return {
    ...movie,
    rating: existing?.rating ?? movie.rating,
    votes: existing?.votes ?? movie.votes,
    director: movie.director ?? localExtras.director ?? existing?.director,
    badge: localExtras.badge ?? existing?.badge ?? movie.badge,
    cast: movie.cast ?? localExtras.cast ?? existing?.cast,
    seasons: movie.seasons ?? localExtras.seasons ?? existing?.seasons,
    episodes: movie.episodes ?? localExtras.episodes ?? existing?.episodes,
    episodeList: movie.episodeList ?? localExtras.episodeList ?? existing?.episodeList,
  }
}

function mapToMovie(c: CatalogContent, existing?: Movie | null): Movie {
  const isPelicula = c.tipo_contenido === "pelicula"
  const reparto = c.reparto ?? []
  const temporadas = c.temporadas ?? []
  const director = reparto.find((person) => normalizeRoleText(person.rol_nombre).includes("director"))
  const cast = reparto
    .filter((person) => !normalizeRoleText(person.rol_nombre).includes("director"))
    .map((person) => person.nombre)
    .filter(Boolean)
  const episodeList = temporadas.flatMap((season) =>
    (season.episodios ?? []).map((episode) => ({
      season: season.numero_temporada,
      episode: episode.numero_episodio,
      title: episode.titulo,
      videoUrl: episode.url_video || "",
    }))
  )

  return mergeLocalFields({
    id: c.id,
    title: c.titulo,
    year: c.anio_estreno,
    duration: String(c.duracion_minutos || 0),
    poster: c.url_poster,
    backdrop: c.url_backdrop || c.url_poster,
    videoUrl: c.url_video || undefined,
    rating: 0,
    votes: 0,
    genre: (c.generos || []).filter(Boolean).map(mapGenreToFrontend),
    description: c.sinopsis,
    maturityRating: c.clasificacion_edad,
    type: isPelicula ? "movie" : "series",
    director: director?.nombre,
    cast: cast.length > 0 ? cast : undefined,
    seasons: temporadas.length || undefined,
    episodes: episodeList.length || undefined,
    episodeList: episodeList.length > 0 ? episodeList : undefined,
  }, existing)
}

function episodeListToTemporadas(episodeList: Movie["episodeList"]) {
  if (!episodeList || episodeList.length === 0) return []
  const byseason = new Map<number, typeof episodeList>()
  for (const ep of episodeList) {
    if (!byseason.has(ep.season)) byseason.set(ep.season, [])
    byseason.get(ep.season)!.push(ep)
  }
  return Array.from(byseason.entries())
    .sort(([a], [b]) => a - b)
    .map(([season, episodes]) => ({
      numero_temporada: season,
      episodios: episodes
        .sort((a, b) => a.episode - b.episode)
        .map((ep) => ({
          numero_episodio: ep.episode,
          titulo: ep.title,
          url_video: ep.videoUrl || undefined,
        })),
    }))
}

function mapToBackendMovie(data: Omit<Movie, "id">) {
  const durationSecs = parseInt(data.duration) || 0
  return {
    titulo: data.title,
    sinopsis: data.description,
    tipo_contenido: data.type === "movie" ? "pelicula" : "serie",
    anio_estreno: data.year,
    duracion_minutos: durationSecs,
    clasificacion_edad: data.maturityRating,
    url_poster: data.poster,
    url_backdrop: data.backdrop,
    url_video: data.videoUrl,
    generos: data.genre.map(mapGenreToBackend),
  }
}

function mapToScheduledPremiere(c: CatalogContent): ScheduledPremiere {
  let premiereDate = ""
  let premiereTime = "20:00"
  if (c.fecha_estreno_disponible) {
    // Backend stores the raw admin input as UTC literal (no conversion).
    // Stripping the timezone designator makes the browser parse it as local time,
    // recovering the exact datetime the admin entered.
    const naiveStr = c.fecha_estreno_disponible
      .replace(/Z$/, "")
      .replace(/[+-]\d{2}:\d{2}$/, "")
    const d = new Date(naiveStr)
    premiereDate = [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, "0"),
      String(d.getDate()).padStart(2, "0"),
    ].join("-")
    premiereTime = [
      String(d.getHours()).padStart(2, "0"),
      String(d.getMinutes()).padStart(2, "0"),
    ].join(":")
  }

  let status: ScheduledPremiere["status"] = "scheduled"
  if (c.estado_publicacion === "publicado") {
    status = "passed"
  } else if (premiereDate) {
    const ms = new Date(`${premiereDate}T${premiereTime}`).getTime()
    if (ms < Date.now()) status = "passed"
  }

  return {
    id: c.id,
    movieId: c.id,
    title: c.titulo,
    premiereDate,
    premiereTime,
    status,
  }
}

const BACKEND_ACTION_MAP: Record<string, AuditAction> = {
  CREATE: "CREAR_PELICULA",
  UPDATE: "EDITAR_PELICULA",
  SCHEDULE: "PROGRAMAR_ESTRENO",
  PUBLISH: "EDITAR_PELICULA",
  DELETE: "ELIMINAR_PELICULA",
}

function mapToAuditEntry(e: AuditLogEntry): AuditEntry {
  let title = ""
  let type = ""
  try {
    const cambios = JSON.parse(e.resumen_cambios)
    title = cambios.titulo || cambios.titulo_nuevo || cambios.titulo_anterior || ""
    type = cambios.tipo_contenido || cambios.tipo_contenido_nuevo || cambios.tipo_contenido_anterior || ""
  } catch {}
  let action = BACKEND_ACTION_MAP[e.accion] || "EDITAR_PELICULA"
  if (type === "serie") {
    if (action === "CREAR_PELICULA") action = "CREAR_SERIE"
    if (action === "EDITAR_PELICULA") action = "EDITAR_SERIE"
    if (action === "ELIMINAR_PELICULA") action = "ELIMINAR_SERIE"
  }
  return {
    id: e.id,
    timestamp: e.creado_en,
    action,
    tableAffected: e.tabla_afectada || "contenido",
    entityId: e.contenido_id,
    entityTitle: title || e.contenido_id,
    user: e.usuario_admin_nombre || e.usuario_admin_id.slice(0, 8) + "...",
    previousState: e.estado_anterior || "-",
    newState: e.estado_nuevo || "-",
    details: e.resumen_cambios || e.accion,
  }
}

function mapToAuthAuditEntry(e: AuthAuditEntry): AuthAuditEntryMapped {
  return {
    id: e.id,
    timestamp: e.timestamp,
    action: e.accion as AuthAuditAction,
    usuarioId: e.usuario_id || "",
    usuarioNombre: e.usuario_nombre || e.usuario_id || "Sistema",
    detalle: e.detalle || "",
  }
}

function mapToSubscriptionAuditEntry(e: SubscriptionAuditEntry): SubscriptionAuditEntryMapped {
  return {
    id: e.id,
    timestamp: e.timestamp,
    action: e.accion as SubscriptionAuditAction,
    subscriptionId: e.suscripcion_id || "",
    usuarioId: e.usuario_id || "",
    usuarioNombre: e.usuario_nombre || e.usuario_id || "Sistema",
    estadoAnterior: e.estado_anterior || "-",
    estadoNuevo: e.estado_nuevo || "-",
    detalle: e.detalle || "",
  }
}

// ─── Context ──────────────────────────────────────────────────────────────────

interface AdminContextValue {
  movies: Movie[]
  scheduledPremieres: ScheduledPremiere[]
  auditLog: AuditEntry[]
  authAuditLog: AuthAuditEntryMapped[]
  subscriptionAuditLog: SubscriptionAuditEntryMapped[]
  loading: boolean
  addMovie(data: Omit<Movie, "id">): Promise<void>
  updateMovie(id: string, data: Omit<Movie, "id">): Promise<void>
  deleteMovie(id: string): Promise<void>
  addPremiere(data: Omit<ScheduledPremiere, "id">): Promise<void>
  updatePremiere(id: string, data: Omit<ScheduledPremiere, "id">): Promise<void>
  deletePremiere(id: string): Promise<void>
  publishScheduled(contentId?: string): Promise<void>
  refreshContent(): Promise<void>
  refreshAuthAudit(): Promise<void>
  refreshSubscriptionAudit(): Promise<void>
}

const AdminContext = createContext<AdminContextValue | null>(null)

export function AdminProvider({ children }: { children: React.ReactNode }) {
  const [movies, setMovies] = useState<Movie[]>([])
  const [auditLog, setAuditLog] = useState<AuditEntry[]>([])
  const [authAuditLog, setAuthAuditLog] = useState<AuthAuditEntryMapped[]>([])
  const [subscriptionAuditLog, setSubscriptionAuditLog] = useState<SubscriptionAuditEntryMapped[]>([])
  const [loading, setLoading] = useState(true)

  // Keep catalog metadata (estado_publicacion, fecha_estreno) mapped by movie id
  const [catalogMap, setCatalogMap] = useState<Map<string, CatalogContent>>(new Map())

  const refreshContent = useCallback(async () => {
    try {
      const res = await apiListAllContent(1, 200)
      if (res.success) {
        const items = res.data || []
        setMovies((prev) =>
          items.map((item) => mapToMovie(item, prev.find((movie) => movie.id === item.id)))
        )
        const map = new Map<string, CatalogContent>()
        items.forEach((c) => map.set(c.id, c))
        setCatalogMap(map)
      }
    } catch {
      // Keep current state on error
    }
  }, [])

  const refreshAudit = useCallback(async () => {
    try {
      const res = await apiGetAuditLog({ page: 1, limit: 100 })
      if (res.success) {
        setAuditLog((res.data || []).map(mapToAuditEntry))
      }
    } catch {}
  }, [])

  const refreshAuthAudit = useCallback(async () => {
    try {
      const res = await apiGetAuthAuditLog({ page: 1, limit: 100 })
      if (res.success) {
        setAuthAuditLog((res.data || []).map(mapToAuthAuditEntry))
      }
    } catch {}
  }, [])

  const refreshSubscriptionAudit = useCallback(async () => {
    try {
      const res = await apiGetSubscriptionAuditLog({ page: 1, limit: 100 })
      if (res.success) {
        setSubscriptionAuditLog((res.data || []).map(mapToSubscriptionAuditEntry))
      }
    } catch {}
  }, [])

  useEffect(() => {
    let cancelled = false
    async function bootstrap() {
      setLoading(true)
      await Promise.all([refreshContent(), refreshAudit(), refreshAuthAudit(), refreshSubscriptionAudit()])
      if (!cancelled) setLoading(false)
    }
    bootstrap()
    return () => { cancelled = true }
  }, [refreshContent, refreshAudit, refreshAuthAudit, refreshSubscriptionAudit])

  const scheduledPremieres = useMemo(() => {
    const result: ScheduledPremiere[] = []
    catalogMap.forEach((c) => {
      if (
        c.estado_publicacion === "programado" ||
        (c.estado_publicacion === "publicado" && c.fecha_estreno_disponible)
      ) {
        result.push(mapToScheduledPremiere(c))
      }
    })
    return result.sort(
      (a, b) =>
        new Date(`${a.premiereDate}T${a.premiereTime}`).getTime() -
        new Date(`${b.premiereDate}T${b.premiereTime}`).getTime()
    )
  }, [catalogMap])

  const addMovie = useCallback(async (data: Omit<Movie, "id">) => {
    const backend = mapToBackendMovie(data)
    const res = await apiCreateContent(backend)
    if (!res.success || !res.data) {
      throw new Error(res.error_message || "No se pudo crear el contenido")
    }
    const newId = res.data.id
    if (data.type === "series" && data.episodeList && data.episodeList.length > 0) {
      await apiSaveSeriesEpisodes(newId, episodeListToTemporadas(data.episodeList))
    }
    saveLocalMovieExtras(newId, data)
    setMovies((prev) => [...prev, mapToMovie(res.data, { id: newId, ...data })])
    setCatalogMap((prev) => {
      const next = new Map(prev)
      next.set(newId, res.data!)
      return next
    })
    refreshAudit()
  }, [refreshAudit])

  const updateMovie = useCallback(async (id: string, data: Omit<Movie, "id">) => {
    const backend = mapToBackendMovie(data)
    const res = await apiUpdateContent(id, backend)
    if (!res.success || !res.data) {
      throw new Error(res.error_message || "No se pudo actualizar el contenido")
    }
    if (data.type === "series" && data.episodeList !== undefined) {
      await apiSaveSeriesEpisodes(id, episodeListToTemporadas(data.episodeList))
    }
    saveLocalMovieExtras(id, data)
    setMovies((prev) => prev.map((m) => (m.id === id ? mapToMovie(res.data!, { id, ...data }) : m)))
    setCatalogMap((prev) => {
      const next = new Map(prev)
      next.set(id, res.data!)
      return next
    })
    refreshAudit()
  }, [refreshAudit])

  const deleteMovie = useCallback(async (id: string) => {
    const res = await apiDeleteContent(id)
    if (!res.success) {
      throw new Error(res.error_message || "No se pudo eliminar el contenido")
    }

    setMovies((prev) => prev.filter((m) => m.id !== id))
    deleteLocalMovieExtras(id)
    setCatalogMap((prev) => {
      const next = new Map(prev)
      next.delete(id)
      return next
    })
    refreshAudit()
  }, [refreshAudit])

  const addPremiere = useCallback(async (data: Omit<ScheduledPremiere, "id">) => {
    const fullDate = `${data.premiereDate}T${data.premiereTime}:00`
    const res = await apiScheduleContent(data.movieId, fullDate)
    if (res.success && res.data) {
      setCatalogMap((prev) => {
        const next = new Map(prev)
        next.set(data.movieId, res.data!)
        return next
      })
      setMovies((prev) =>
        prev.map((m) => (m.id === data.movieId ? mapToMovie(res.data!) : m))
      )
      refreshAudit()
    }
  }, [refreshAudit])

  const updatePremiere = useCallback(async (id: string, data: Omit<ScheduledPremiere, "id">) => {
    const fullDate = `${data.premiereDate}T${data.premiereTime}:00`
    const res = await apiScheduleContent(id, fullDate)
    if (res.success && res.data) {
      setCatalogMap((prev) => {
        const next = new Map(prev)
        next.set(id, res.data!)
        return next
      })
      setMovies((prev) =>
        prev.map((m) => (m.id === id ? mapToMovie(res.data!) : m))
      )
      refreshAudit()
    }
  }, [refreshAudit])

  const deletePremiere = useCallback(async (id: string) => {
    const movie = movies.find((m) => m.id === id)
    if (!movie) {
      throw new Error("No se encontro el contenido del estreno")
    }

    const res = await apiUpdateContent(id, {
      ...mapToBackendMovie(movie),
      estado_publicacion: "borrador",
      fecha_estreno_disponible: null,
    })
    if (!res.success || !res.data) {
      throw new Error(res.error_message || "No se pudo eliminar el estreno")
    }

    setCatalogMap((prev) => {
      const next = new Map(prev)
      next.set(id, res.data!)
      return next
    })
    setMovies((prev) =>
      prev.map((m) => (m.id === id ? mapToMovie(res.data!, m) : m))
    )
    refreshAudit()
  }, [movies, refreshAudit])

  const publishScheduled = useCallback(async (contentId?: string) => {
    await apiPublishScheduled(contentId)
    await refreshContent()
    await refreshAudit()
  }, [refreshContent, refreshAudit])

  const value = useMemo<AdminContextValue>(
    () => ({
      movies,
      scheduledPremieres,
      auditLog,
      authAuditLog,
      subscriptionAuditLog,
      loading,
      addMovie,
      updateMovie,
      deleteMovie,
      addPremiere,
      updatePremiere,
      deletePremiere,
      publishScheduled,
      refreshContent,
      refreshAuthAudit,
      refreshSubscriptionAudit,
    }),
    [
      movies,
      scheduledPremieres,
      auditLog,
      authAuditLog,
      subscriptionAuditLog,
      loading,
      addMovie,
      updateMovie,
      deleteMovie,
      addPremiere,
      updatePremiere,
      deletePremiere,
      publishScheduled,
      refreshContent,
      refreshAuthAudit,
      refreshSubscriptionAudit,
    ]
  )

  return <AdminContext.Provider value={value}>{children}</AdminContext.Provider>
}

export function useAdmin() {
  const ctx = useContext(AdminContext)
  if (!ctx) throw new Error("useAdmin must be used within AdminProvider")
  return ctx
}
