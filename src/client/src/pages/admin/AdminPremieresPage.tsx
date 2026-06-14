import { useState, useEffect } from "react"
import { CalendarClock, Plus, Edit2, Trash2, Clock, Film, Tv, X, Check, Search, ArrowLeft } from "lucide-react"
import { Link } from "react-router-dom"
import { motion, AnimatePresence } from "framer-motion"
import { useAdmin } from "@/contexts/AdminContext"
import type { ScheduledPremiere } from "@/contexts/AdminContext"
import DeleteConfirmModal from "./components/DeleteConfirmModal"

// ─── Premiere Form Modal ────────────────────────────────────────────────────

interface PremiereFormProps {
  open: boolean
  onClose: () => void
  onSubmit: (data: Omit<ScheduledPremiere, "id">) => void
  initialData?: ScheduledPremiere | null
  movies: ReturnType<typeof useAdmin>["movies"]
}

function PremiereFormModal({ open, onClose, onSubmit, initialData, movies }: PremiereFormProps) {
  const [movieId, setMovieId] = useState<string>(initialData?.movieId ?? movies[0]?.id ?? "")
  const [date, setDate] = useState(initialData?.premiereDate ?? "")
  const [time, setTime] = useState(initialData?.premiereTime ?? "20:00")
  const [search, setSearch] = useState("")
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    if (open) {
      setMovieId(initialData?.movieId ?? movies[0]?.id ?? "")
      setDate(initialData?.premiereDate ?? "")
      setTime(initialData?.premiereTime ?? "20:00")
      setSearch("")
      setErrors({})
    }
  }, [open, initialData, movies])

  const filteredMovies = movies.filter((m) =>
    m.title.toLowerCase().includes(search.toLowerCase())
  )

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault()
    const errs: Record<string, string> = {}
    if (!movieId) errs.movie = "Selecciona un titulo"
    if (!date) errs.date = "La fecha es requerida"
    if (!time) errs.time = "La hora es requerida"
    if (Object.keys(errs).length > 0) { setErrors(errs); return }
    const movie = movies.find((m) => m.id === movieId)
    onSubmit({ movieId, title: movie?.title ?? "", premiereDate: date, premiereTime: time, status: "scheduled" })
    onClose()
  }

  const selectedMovie = movies.find((m) => m.id === movieId)

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ type: "spring", stiffness: 300, damping: 28 }}
            className="relative z-10 flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
          >
            {/* Header */}
            <div className="flex flex-shrink-0 items-center justify-between border-b border-border px-6 py-4">
              <div>
                <h2 className="text-base font-bold text-foreground">
                  {initialData ? "Editar estreno" : "Programar estreno"}
                </h2>
                <p className="text-xs text-muted-foreground">
                  Define la fecha y hora exacta del estreno
                </p>
              </div>
              <button onClick={onClose} className="rounded-lg p-2 transition-colors hover:bg-muted">
                <X className="h-4 w-4 text-muted-foreground" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto">
              <div className="space-y-5 px-6 py-5">

                {/* Movie selector */}
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-foreground">
                    Titulo *
                  </label>
                  <div className="relative mb-2">
                    <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                    <input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Buscar titulo..."
                      className="w-full rounded-xl border border-border bg-background py-2 pl-9 pr-3 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/20"
                    />
                  </div>
                  <div className="max-h-44 space-y-0.5 overflow-y-auto rounded-xl border border-border bg-background p-1">
                    {filteredMovies.length === 0 ? (
                      <p className="py-3 text-center text-xs text-muted-foreground">Sin resultados</p>
                    ) : (
                      filteredMovies.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setMovieId(m.id)}
                          className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors ${
                            movieId === m.id
                              ? "bg-primary/10 text-primary"
                              : "text-foreground hover:bg-muted"
                          }`}
                        >
                          <img
                            src={m.poster}
                            alt={m.title}
                            className="h-8 w-6 flex-shrink-0 rounded-md object-cover"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium">{m.title}</p>
                            <p className="text-xs text-muted-foreground">
                              {m.year} · {m.type === "movie" ? "Pelicula" : "Serie"}
                            </p>
                          </div>
                          {movieId === m.id && (
                            <Check className="h-4 w-4 flex-shrink-0 text-primary" />
                          )}
                        </button>
                      ))
                    )}
                  </div>
                  {errors.movie && (
                    <p className="mt-1 text-xs text-destructive">{errors.movie}</p>
                  )}
                </div>

                {/* Selected preview */}
                {selectedMovie && (
                  <div className="flex items-center gap-3 rounded-xl border border-primary/20 bg-primary/5 p-3">
                    <img
                      src={selectedMovie.poster}
                      alt={selectedMovie.title}
                      className="h-12 w-8 flex-shrink-0 rounded-lg object-cover"
                    />
                    <div>
                      <p className="text-sm font-semibold text-foreground">{selectedMovie.title}</p>
                      <div className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                        {selectedMovie.type === "movie" ? (
                          <Film className="h-3 w-3" />
                        ) : (
                          <Tv className="h-3 w-3" />
                        )}
                        <span>{selectedMovie.type === "movie" ? "Pelicula" : "Serie"} · {selectedMovie.year}</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Date & Time */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-foreground">
                      Fecha *
                    </label>
                    <input
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                    />
                    {errors.date && (
                      <p className="mt-1 text-xs text-destructive">{errors.date}</p>
                    )}
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-foreground">
                      Hora *
                    </label>
                    <input
                      type="time"
                      value={time}
                      onChange={(e) => setTime(e.target.value)}
                      className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                    />
                    {errors.time && (
                      <p className="mt-1 text-xs text-destructive">{errors.time}</p>
                    )}
                  </div>
                </div>
              </div>
            </form>

            {/* Footer */}
            <div className="flex flex-shrink-0 items-center justify-end gap-3 border-t border-border px-6 py-4">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-border px-4 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => handleSubmit()}
                className="flex items-center gap-2 rounded-xl bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
              >
                <CalendarClock className="h-4 w-4" />
                {initialData ? "Guardar cambios" : "Programar"}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}

// ─── Status badge helper ────────────────────────────────────────────────────

function StatusBadge({ status }: { status: ScheduledPremiere["status"] }) {
  const map = {
    live: "bg-green-500/15 text-green-600",
    passed: "bg-muted text-muted-foreground",
    scheduled: "bg-chart-3/15 text-chart-3",
  }
  const labels = { live: "En vivo", passed: "Pasado", scheduled: "Programado" }
  return (
    <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${map[status]}`}>
      {labels[status]}
    </span>
  )
}

// ─── Main page ──────────────────────────────────────────────────────────────

export default function AdminPremieresPage() {
  const { movies, scheduledPremieres, addPremiere, updatePremiere, deletePremiere } = useAdmin()
  const [formOpen, setFormOpen] = useState(false)
  const [editTarget, setEditTarget] = useState<ScheduledPremiere | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<ScheduledPremiere | null>(null)
  const [filter, setFilter] = useState<"all" | "scheduled" | "passed">("all")

  const filtered = scheduledPremieres
    .filter((p) => filter === "all" || p.status === filter)
    .sort(
      (a, b) =>
        new Date(`${a.premiereDate}T${a.premiereTime}`).getTime() -
        new Date(`${b.premiereDate}T${b.premiereTime}`).getTime()
    )

  const handleEdit = (p: ScheduledPremiere) => { setEditTarget(p); setFormOpen(true) }
  const handleAdd = () => { setEditTarget(null); setFormOpen(true) }

  const handleFormSubmit = (data: Omit<ScheduledPremiere, "id">) => {
    if (editTarget) updatePremiere(editTarget.id, data)
    else addPremiere(data)
  }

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
            <CalendarClock className="h-5 w-5 text-primary" />
            Estrenos
          </h1>
          <p className="text-sm text-muted-foreground">
            Calendariza cuando un titulo pasa a ser visible en cartelera
          </p>
        </div>
        <button
          onClick={handleAdd}
          className="flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
        >
          <Plus className="h-4 w-4" />
          Programar estreno
        </button>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-1 rounded-xl border border-border bg-card p-1 w-fit">
        {(["all", "scheduled", "passed"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`rounded-lg px-4 py-1.5 text-sm font-medium transition-colors ${
              filter === f
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {f === "all" ? "Todos" : f === "scheduled" ? "Programados" : "Pasados"}
          </button>
        ))}
      </div>

      {/* List */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-border bg-card py-20 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-muted">
            <CalendarClock className="h-6 w-6 text-muted-foreground" />
          </div>
          <p className="text-sm font-medium text-foreground">No hay estrenos aqui</p>
          <p className="text-xs text-muted-foreground">
            Haz clic en &ldquo;Programar estreno&rdquo; para agregar uno
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">
          {filtered.map((premiere) => {
            const movie = movies.find((m) => m.id === premiere.movieId)
            const dateObj = new Date(`${premiere.premiereDate}T${premiere.premiereTime}`)
            const formattedDate = dateObj.toLocaleDateString("es-GT", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            })

            return (
              <div
                key={premiere.id}
                className="flex items-center gap-4 px-5 py-4 transition-colors hover:bg-muted/20"
              >
                {/* Date block */}
                <div className="w-10 flex-shrink-0 text-center">
                  <p className="text-xl font-bold leading-none text-foreground">
                    {dateObj.getDate()}
                  </p>
                  <p className="text-[10px] font-semibold uppercase text-muted-foreground">
                    {dateObj.toLocaleDateString("es-GT", { month: "short" })}
                  </p>
                  <p className="text-[10px] text-muted-foreground">{dateObj.getFullYear()}</p>
                </div>

                <div className="h-12 w-px flex-shrink-0 rounded-full bg-border" />

                {movie && (
                  <img
                    src={movie.poster}
                    alt={movie.title}
                    className="h-14 w-10 flex-shrink-0 rounded-lg object-cover"
                  />
                )}

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-foreground">
                    {premiere.title}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <div className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      <span>{premiere.premiereTime} hrs</span>
                    </div>
                    {movie && (
                      <>
                        <span className="text-border">·</span>
                        <div className="flex items-center gap-1">
                          {movie.type === "movie" ? (
                            <Film className="h-3 w-3" />
                          ) : (
                            <Tv className="h-3 w-3" />
                          )}
                          <span>{movie.type === "movie" ? "Pelicula" : "Serie"}</span>
                        </div>
                      </>
                    )}
                  </div>
                  <p className="mt-0.5 hidden text-xs text-muted-foreground capitalize sm:block">
                    {formattedDate}
                  </p>
                </div>

                <StatusBadge status={premiere.status} />

                <div className="flex flex-shrink-0 items-center gap-1">
                  <button
                    onClick={() => handleEdit(premiere)}
                    className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary"
                  >
                    <Edit2 className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => setDeleteTarget(premiere)}
                    className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <PremiereFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onSubmit={handleFormSubmit}
        initialData={editTarget}
        movies={movies}
      />

      <DeleteConfirmModal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) await deletePremiere(deleteTarget.id)
          setDeleteTarget(null)
        }}
        title={deleteTarget?.title ?? ""}
      />
    </div>
  )
}
