import { createContext, useContext, useState, useMemo } from "react"
import type { Movie } from "@/types/movie"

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
  entityId: string
  entityTitle: string
  user: string
  details?: string
}

// ─── Mock data ────────────────────────────────────────────────────────────────

const MOCK_MOVIES: Movie[] = [
  {
    id: "m1",
    title: "Codigo Quetzal",
    year: 2024,
    duration: "2h 08min",
    poster: "https://picsum.photos/seed/qtz1/300/450",
    backdrop: "https://picsum.photos/seed/qtz1b/1280/720",
    rating: 8.2,
    votes: 4120,
    badge: "Estreno",
    genre: ["accion", "thriller"],
    description: "Un agente encubierto guatemalteco debe infiltrarse en una red de ciberespionaje que amenaza la seguridad regional.",
    director: "Ana Lucía Méndez",
    cast: ["Carlos Estrada", "Viviana López", "Ricardo Tun"],
    maturityRating: "13+",
    type: "movie",
    videoUrl: "",
  },
  {
    id: "m2",
    title: "Horizontes del Lago",
    year: 2023,
    duration: "1h 52min",
    poster: "https://picsum.photos/seed/lago2/300/450",
    backdrop: "https://picsum.photos/seed/lago2b/1280/720",
    rating: 7.6,
    votes: 2890,
    genre: ["drama", "romance"],
    description: "Dos desconocidos se encuentran a orillas del lago Atitlán y descubren que sus vidas están entrelazadas de maneras inesperadas.",
    director: "Roberto Juárez",
    cast: ["Sofía Morales", "Diego Chen"],
    maturityRating: "PG",
    type: "movie",
    videoUrl: "",
  },
  {
    id: "m3",
    title: "La Bestia del Volcán",
    year: 2025,
    duration: "1h 44min",
    poster: "https://picsum.photos/seed/volc3/300/450",
    backdrop: "https://picsum.photos/seed/volc3b/1280/720",
    rating: 7.1,
    votes: 1560,
    badge: "Top 10",
    genre: ["terror", "thriller"],
    description: "Una expedición científica desata algo antiguo en las cavernas del volcán Santiaguito.",
    director: "Marcos Pérez",
    cast: ["Laura Ajú", "Héctor Batz", "Alejandro Caal"],
    maturityRating: "16+",
    type: "movie",
    videoUrl: "",
  },
  {
    id: "m4",
    title: "Corazón de Maíz",
    year: 2022,
    duration: "1h 38min",
    poster: "https://picsum.photos/seed/maiz4/300/450",
    backdrop: "https://picsum.photos/seed/maiz4b/1280/720",
    rating: 8.8,
    votes: 6700,
    genre: ["drama", "documental"],
    description: "Documental sobre las comunidades mayas que preservan el cultivo ancestral del maíz ante el avance de la agroindustria.",
    director: "Ixchel Toj",
    cast: ["Comunidad de Sipacapa"],
    maturityRating: "G",
    type: "movie",
    videoUrl: "",
  },
  {
    id: "m5",
    title: "Neon Tikal",
    year: 2026,
    duration: "2h 01min",
    poster: "https://picsum.photos/seed/neon5/300/450",
    backdrop: "https://picsum.photos/seed/neon5b/1280/720",
    rating: 6.9,
    votes: 820,
    badge: "Pre-estreno",
    genre: ["ciencia-ficcion", "accion"],
    description: "En el año 2147, las ruinas de Tikal son el último refugio humano en un mundo dominado por IA corporativas.",
    director: "Samuel Gómez",
    cast: ["Andrea Xol", "Daniel Marroquín"],
    maturityRating: "13+",
    type: "movie",
    videoUrl: "",
  },
  {
    id: "m6",
    title: "El Último Huipil",
    year: 2023,
    duration: "1h 29min",
    poster: "https://picsum.photos/seed/huip6/300/450",
    backdrop: "https://picsum.photos/seed/huip6b/1280/720",
    rating: 9.1,
    votes: 3340,
    genre: ["drama", "documental"],
    description: "La historia de una tejedora de Nebaj cuyo arte corre el riesgo de desaparecer con ella.",
    director: "Rosa Mendoza",
    cast: ["Petrona Laynez"],
    maturityRating: "G",
    type: "movie",
    videoUrl: "",
  },
  {
    id: "s1",
    title: "Horizontes",
    year: 2024,
    duration: "48min/ep",
    poster: "https://picsum.photos/seed/hor_s1/300/450",
    backdrop: "https://picsum.photos/seed/hor_s1b/1280/720",
    rating: 8.4,
    votes: 9210,
    badge: "Nueva temporada",
    genre: ["drama", "thriller"],
    description: "Una fiscal incorruptible enfrenta una red de corrupción que llega hasta los más altos niveles del poder guatemalteco.",
    director: "Claudia Fuentes",
    cast: ["Patricia Ramos", "Eduardo Lima", "Silvia Bac"],
    maturityRating: "16+",
    type: "series",
    seasons: 2,
    episodes: 18,
    videoUrl: "",
  },
  {
    id: "s2",
    title: "Xibalbá",
    year: 2025,
    duration: "35min/ep",
    poster: "https://picsum.photos/seed/xib_s2/300/450",
    backdrop: "https://picsum.photos/seed/xib_s2b/1280/720",
    rating: 7.9,
    votes: 5670,
    genre: ["fantasia", "terror"],
    description: "Seis jóvenes descubren que los mitos del inframundo maya son más reales de lo que pensaban.",
    director: "Iván Coy",
    cast: ["Jennifer Xó", "Raúl Caal", "Mónica Tzul"],
    maturityRating: "13+",
    type: "series",
    seasons: 1,
    episodes: 8,
    videoUrl: "",
  },
  {
    id: "s3",
    title: "Barrio Central",
    year: 2023,
    duration: "28min/ep",
    poster: "https://picsum.photos/seed/bar_s3/300/450",
    backdrop: "https://picsum.photos/seed/bar_s3b/1280/720",
    rating: 7.3,
    votes: 4100,
    genre: ["comedia", "drama"],
    description: "Comedia de situación sobre los habitantes de un vecindario de la Ciudad de Guatemala.",
    director: "Luis Cifuentes",
    cast: ["Mario Polanco", "Wendy Asencio", "Abel Cux"],
    maturityRating: "PG",
    type: "series",
    seasons: 3,
    episodes: 36,
    videoUrl: "",
  },
]

const MOCK_PREMIERES: ScheduledPremiere[] = [
  {
    id: "p1",
    movieId: "m5",
    title: "Neon Tikal",
    premiereDate: "2026-06-20",
    premiereTime: "20:00",
    status: "scheduled",
  },
  {
    id: "p2",
    movieId: "s2",
    title: "Xibalbá — Temporada 2",
    premiereDate: "2026-07-04",
    premiereTime: "21:00",
    status: "scheduled",
  },
  {
    id: "p3",
    movieId: "m1",
    title: "Codigo Quetzal — Reestreno 4K",
    premiereDate: "2026-06-28",
    premiereTime: "19:30",
    status: "scheduled",
  },
  {
    id: "p4",
    movieId: "s1",
    title: "Horizontes — Temporada 3",
    premiereDate: "2026-05-10",
    premiereTime: "20:00",
    status: "passed",
  },
]

const MOCK_AUDIT: AuditEntry[] = [
  {
    id: "a1",
    timestamp: "2026-06-10T14:23:11.000Z",
    action: "CREAR_PELICULA",
    entityId: "m5",
    entityTitle: "Neon Tikal",
    user: "admin@quetxaltv.gt",
    details: "Creado con badge Pre-estreno",
  },
  {
    id: "a2",
    timestamp: "2026-06-10T14:31:05.000Z",
    action: "PROGRAMAR_ESTRENO",
    entityId: "p1",
    entityTitle: "Neon Tikal",
    user: "admin@quetxaltv.gt",
    details: "2026-06-20 a las 20:00",
  },
  {
    id: "a3",
    timestamp: "2026-06-09T09:05:44.000Z",
    action: "EDITAR_SERIE",
    entityId: "s1",
    entityTitle: "Horizontes",
    user: "content@quetxaltv.gt",
    details: "Actualizado badge a 'Nueva temporada'",
  },
  {
    id: "a4",
    timestamp: "2026-06-08T17:12:30.000Z",
    action: "CREAR_SERIE",
    entityId: "s2",
    entityTitle: "Xibalbá",
    user: "admin@quetxaltv.gt",
    details: "Serie agregada al catalogo",
  },
  {
    id: "a5",
    timestamp: "2026-06-07T11:45:00.000Z",
    action: "ELIMINAR_PELICULA",
    entityId: "m_old",
    entityTitle: "Prueba Draft",
    user: "admin@quetxaltv.gt",
    details: "Contenido de prueba eliminado",
  },
  {
    id: "a6",
    timestamp: "2026-06-06T15:20:18.000Z",
    action: "PROGRAMAR_ESTRENO",
    entityId: "p2",
    entityTitle: "Xibalbá — Temporada 2",
    user: "content@quetxaltv.gt",
    details: "2026-07-04 a las 21:00",
  },
  {
    id: "a7",
    timestamp: "2026-06-05T08:55:02.000Z",
    action: "EDITAR_PELICULA",
    entityId: "m4",
    entityTitle: "Corazón de Maíz",
    user: "content@quetxaltv.gt",
    details: "Actualizada descripcion y reparto",
  },
  {
    id: "a8",
    timestamp: "2026-06-04T13:00:00.000Z",
    action: "ELIMINAR_ESTRENO",
    entityId: "p_old",
    entityTitle: "Barrio Central — Especial",
    user: "admin@quetxaltv.gt",
    details: "Estreno cancelado por produccion",
  },
]

// ─── Context ──────────────────────────────────────────────────────────────────

interface AdminContextValue {
  movies: Movie[]
  scheduledPremieres: ScheduledPremiere[]
  auditLog: AuditEntry[]
  addMovie(data: Omit<Movie, "id">): void
  updateMovie(id: string, data: Omit<Movie, "id">): void
  deleteMovie(id: string): void
  addPremiere(data: Omit<ScheduledPremiere, "id">): void
  updatePremiere(id: string, data: Omit<ScheduledPremiere, "id">): void
  deletePremiere(id: string): void
}

const AdminContext = createContext<AdminContextValue | null>(null)

function log(
  prev: AuditEntry[],
  action: AuditAction,
  entityId: string,
  entityTitle: string,
  details?: string
): AuditEntry[] {
  const entry: AuditEntry = {
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    action,
    entityId,
    entityTitle,
    user: "admin@quetxaltv.gt",
    details,
  }
  return [entry, ...prev]
}

export function AdminProvider({ children }: { children: React.ReactNode }) {
  const [movies, setMovies] = useState<Movie[]>(MOCK_MOVIES)
  const [scheduledPremieres, setPremieres] = useState<ScheduledPremiere[]>(MOCK_PREMIERES)
  const [auditLog, setAuditLog] = useState<AuditEntry[]>(MOCK_AUDIT)

  const value = useMemo<AdminContextValue>(
    () => ({
      movies,
      scheduledPremieres,
      auditLog,

      addMovie(data) {
        const id = crypto.randomUUID()
        setMovies((prev) => [...prev, { ...data, id }])
        setAuditLog((prev) =>
          log(prev, data.type === "movie" ? "CREAR_PELICULA" : "CREAR_SERIE", id, data.title)
        )
      },

      updateMovie(id, data) {
        setMovies((prev) => prev.map((m) => (m.id === id ? { ...data, id } : m)))
        setAuditLog((prev) =>
          log(prev, data.type === "movie" ? "EDITAR_PELICULA" : "EDITAR_SERIE", id, data.title)
        )
      },

      deleteMovie(id) {
        const movie = movies.find((m) => m.id === id)
        setMovies((prev) => prev.filter((m) => m.id !== id))
        setAuditLog((prev) =>
          log(
            prev,
            movie?.type === "movie" ? "ELIMINAR_PELICULA" : "ELIMINAR_SERIE",
            id,
            movie?.title ?? id
          )
        )
      },

      addPremiere(data) {
        const id = crypto.randomUUID()
        setPremieres((prev) => [...prev, { ...data, id }])
        setAuditLog((prev) =>
          log(prev, "PROGRAMAR_ESTRENO", id, data.title, `${data.premiereDate} a las ${data.premiereTime}`)
        )
      },

      updatePremiere(id, data) {
        setPremieres((prev) => prev.map((p) => (p.id === id ? { ...data, id } : p)))
        setAuditLog((prev) => log(prev, "EDITAR_ESTRENO", id, data.title))
      },

      deletePremiere(id) {
        const premiere = scheduledPremieres.find((p) => p.id === id)
        setPremieres((prev) => prev.filter((p) => p.id !== id))
        setAuditLog((prev) =>
          log(prev, "ELIMINAR_ESTRENO", id, premiere?.title ?? id)
        )
      },
    }),
    [movies, scheduledPremieres, auditLog]
  )

  return <AdminContext.Provider value={value}>{children}</AdminContext.Provider>
}

export function useAdmin() {
  const ctx = useContext(AdminContext)
  if (!ctx) throw new Error("useAdmin must be used within AdminProvider")
  return ctx
}
