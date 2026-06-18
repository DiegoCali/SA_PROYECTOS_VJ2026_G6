import { useState } from "react"
import { Edit2, Trash2, Search, Plus, Film, Tv, ArrowLeft } from "lucide-react"
import { Link } from "react-router-dom"
import type { Movie } from "@/types/movie"
import { useAdmin } from "@/contexts/AdminContext"
import { getContentById } from "@/api/catalog.api"
import MovieFormModal from "./MovieFormModal"
import DeleteConfirmModal from "./DeleteConfirmModal"

interface ContentTableProps {
  type: "movie" | "series"
}

export default function ContentTable({ type }: ContentTableProps) {
  const { movies, addMovie, updateMovie, deleteMovie } = useAdmin()
  const [search, setSearch] = useState("")
  const [formOpen, setFormOpen] = useState(false)
  const [editTarget, setEditTarget] = useState<Movie | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Movie | null>(null)
  const [loadingEditId, setLoadingEditId] = useState<string | null>(null)

  const filtered = movies
    .filter((m) => m.type === type)
    .filter(
      (m) =>
        m.title.toLowerCase().includes(search.toLowerCase()) ||
        m.genre.some((g) => g.toLowerCase().includes(search.toLowerCase()))
    )

  const handleEdit = async (movie: Movie) => {
    setLoadingEditId(movie.id)
    setEditTarget(movie)
    setFormOpen(true)
    try {
      const detailedMovie = await getContentById(movie.id)
      if (detailedMovie) {
        setEditTarget({
          ...movie,
          ...detailedMovie,
          backdrop: movie.backdrop || detailedMovie.backdrop,
          videoUrl: movie.videoUrl || detailedMovie.videoUrl,
          episodeList: movie.episodeList ?? detailedMovie.episodeList,
          seasons: movie.seasons ?? detailedMovie.seasons,
          episodes: movie.episodes ?? detailedMovie.episodes,
        })
      }
    } finally {
      setLoadingEditId(null)
    }
  }

  const handleAdd = () => {
    setEditTarget(null)
    setFormOpen(true)
  }

  const handleFormSubmit = async (data: Omit<Movie, "id">) => {
    if (editTarget) {
      await updateMovie(editTarget.id, data)
    } else {
      await addMovie(data)
    }
  }

  const typeLabel = type === "movie" ? "Pelicula" : "Serie"
  const TypeIcon = type === "movie" ? Film : Tv

  return (
    <div className="space-y-5">
      {/* Back link */}
      <Link
        to="/admin"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Volver al panel
      </Link>

      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-foreground">
            <TypeIcon className="h-5 w-5 text-primary" />
            {type === "movie" ? "Peliculas" : "Series"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {filtered.length} titulo{filtered.length !== 1 ? "s" : ""} en catalogo
          </p>
        </div>
        <button
          onClick={handleAdd}
          className="flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
        >
          <Plus className="h-4 w-4" />
          Agregar {typeLabel}
        </button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={`Buscar ${type === "movie" ? "pelicula" : "serie"}...`}
          className="w-full rounded-xl border border-border bg-card py-2.5 pl-10 pr-4 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/20"
        />
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        {/* Desktop column headers */}
        <div className="hidden grid-cols-[3rem_1fr_auto_auto_auto] gap-4 border-b border-border bg-muted/40 px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground sm:grid">
          <div />
          <div>Titulo</div>
          <div>Genero</div>
          <div>Año</div>
          <div>Acciones</div>
        </div>

        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-muted">
              <TypeIcon className="h-6 w-6 text-muted-foreground" />
            </div>
            <p className="text-sm font-medium text-foreground">
              {search ? "Sin resultados" : `No hay ${type === "movie" ? "peliculas" : "series"} aun`}
            </p>
            <p className="text-xs text-muted-foreground">
              {search
                ? "Intenta con otro termino"
                : `Haz clic en "Agregar ${typeLabel}" para comenzar`}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {filtered.map((movie) => (
              <div
                key={movie.id}
                className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/20 sm:grid sm:grid-cols-[3rem_1fr_auto_auto_auto]"
              >
                {/* Poster */}
                <img
                  src={movie.poster}
                  alt={movie.title}
                  className="h-14 w-10 flex-shrink-0 rounded-lg object-cover"
                />

                {/* Title & meta */}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-foreground">
                    {movie.title}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">
                    {movie.director && `${movie.director} · `}
                    {movie.maturityRating}
                    {movie.type === "series" && movie.seasons && ` · ${movie.seasons}T`}
                  </p>
                  {movie.badge && (
                    <span className="mt-1 inline-block rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                      {movie.badge}
                    </span>
                  )}
                </div>

                {/* Genre */}
                <div className="hidden flex-wrap gap-1 sm:flex">
                  {movie.genre.slice(0, 2).map((g) => (
                    <span
                      key={g}
                      className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium capitalize text-muted-foreground"
                    >
                      {g}
                    </span>
                  ))}
                </div>

                {/* Year */}
                <span className="hidden text-sm text-muted-foreground sm:block">
                  {movie.year}
                </span>

                {/* Actions */}
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => void handleEdit(movie)}
                    disabled={loadingEditId === movie.id}
                    className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary"
                    title={loadingEditId === movie.id ? "Cargando datos" : "Editar"}
                  >
                    <Edit2 className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => setDeleteTarget(movie)}
                    className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                    title="Eliminar"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <MovieFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onSubmit={handleFormSubmit}
        initialData={editTarget}
        type={type}
      />

      <DeleteConfirmModal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) await deleteMovie(deleteTarget.id)
          setDeleteTarget(null)
        }}
        title={deleteTarget?.title ?? ""}
      />
    </div>
  )
}
