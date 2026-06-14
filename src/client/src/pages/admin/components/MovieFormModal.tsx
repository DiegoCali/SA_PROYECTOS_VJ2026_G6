import { memo, useCallback, useEffect, useRef, useState } from "react"
import {
  X,
  Link as LinkIcon,
  Film,
  Tv,
  Plus,
  Trash2,
} from "lucide-react"
import { motion, AnimatePresence } from "framer-motion"
import type { Movie, Genre, EpisodeEntry } from "@/types/movie"
import { GENRE_LABELS } from "@/types/movie"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

// ─── Props ────────────────────────────────────────────────────────────────────

interface MovieFormModalProps {
  open: boolean
  onClose: () => void
  onSubmit: (data: Omit<Movie, "id">) => void | Promise<void>
  initialData?: Movie | null
  type: "movie" | "series"
}

// ─── Constants ────────────────────────────────────────────────────────────────

const GENRES = Object.entries(GENRE_LABELS) as [Genre, string][]
const MATURITY_RATINGS = ["G", "PG", "PG-13", "13+", "16+", "18+"]

const labelCls = "mb-1.5 block text-xs font-semibold text-foreground"

function parseDurationMins(duration?: string) {
  if (!duration) return ""
  const hourMatch = duration.match(/(\d+)\s*h/i)
  const minuteMatch = duration.match(/(\d+)\s*min/i)
  if (hourMatch || minuteMatch) {
    return String((parseInt(hourMatch?.[1] ?? "0") * 60) + parseInt(minuteMatch?.[1] ?? "0"))
  }
  const minutes = parseInt(duration)
  return Number.isFinite(minutes) && minutes > 0 ? String(minutes) : ""
}

// ─── EpisodeItem (memoized) ───────────────────────────────────────────────────

const EpisodeItem = memo(function EpisodeItem({
  episode,
  index,
  onUpdate,
  onRemove,
}: {
  episode: EpisodeEntry
  index: number
  onUpdate: (index: number, field: keyof EpisodeEntry, value: unknown) => void
  onRemove: (index: number) => void
}) {
  return (
    <div className="flex gap-3 rounded-2xl border border-border bg-muted/20 p-3.5">
      {/* Episode number badge */}
      <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl bg-primary/10">
        <span className="text-base font-bold leading-none text-primary">{episode.episode}</span>
        <span className="text-[9px] font-semibold uppercase text-primary/70">ep</span>
      </div>

      {/* Fields */}
      <div className="min-w-0 flex-1 space-y-2.5">
        <div className="flex items-center gap-2">
          <Input
            value={episode.title}
            onChange={(e) => onUpdate(index, "title", e.target.value)}
            placeholder="Titulo del episodio"
            className="h-8"
          />
          <Button variant="ghost" size="icon-sm" type="button" onClick={() => onRemove(index)}>
            <Trash2 className="h-3.5 w-3.5 text-destructive" />
          </Button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Temp.</span>
            <Input
              type="number"
              value={episode.season}
              onChange={(e) => onUpdate(index, "season", parseInt(e.target.value) || 1)}
              min={1}
              className="h-8"
            />
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Ep.</span>
            <Input
              type="number"
              value={episode.episode}
              onChange={(e) => onUpdate(index, "episode", parseInt(e.target.value) || 1)}
              min={1}
              className="h-8"
            />
          </div>
        </div>
        <div>
          <label className={labelCls}>Link del video</label>
          <Input
            type="url"
            value={episode.videoUrl}
            onChange={(e) => onUpdate(index, "videoUrl", e.target.value)}
            placeholder="https://..."
            className="h-8"
          />
        </div>
      </div>
    </div>
  )
})

// ─── Section wrapper ──────────────────────────────────────────────────────────

function Section({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: React.ReactNode
}) {
  return (
    <section className="space-y-4">
      <div>
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      {children}
    </section>
  )
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function MovieFormModal({
  open,
  onClose,
  onSubmit,
  initialData,
  type,
}: MovieFormModalProps) {
  // ── Controlled state (only reactive fields) ────────────────────────────────
  const [genre, setGenre] = useState<Genre[]>([])
  const [poster, setPoster] = useState("")
  const [backdrop, setBackdrop] = useState("")
  const [videoUrl, setVideoUrl] = useState("")
  const [maturityRating, setMaturityRating] = useState("PG")
  const [episodeList, setEpisodeList] = useState<EpisodeEntry[]>([])
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)
  const [resetKey, setResetKey] = useState(0)

  // ── Uncontrolled refs ──────────────────────────────────────────────────────
  const titleRef = useRef<HTMLInputElement>(null)
  const yearRef = useRef<HTMLInputElement>(null)
  const durationRef = useRef<HTMLInputElement>(null)
  const descriptionRef = useRef<HTMLTextAreaElement>(null)
  const directorRef = useRef<HTMLInputElement>(null)
  const badgeRef = useRef<HTMLInputElement>(null)
  const castRef = useRef<HTMLInputElement>(null)
  const seasonsRef = useRef<HTMLInputElement>(null)
  const episodesCountRef = useRef<HTMLInputElement>(null)

  // ── Reset on open ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (!open) return
    setResetKey((k) => k + 1)
    setGenre((initialData?.genre ?? []) as Genre[])
    setPoster(initialData?.poster ?? "")
    setBackdrop(initialData?.backdrop ?? "")
    setVideoUrl(initialData?.videoUrl ?? "")
    setMaturityRating(initialData?.maturityRating ?? "PG")
    setEpisodeList(initialData?.episodeList ?? [])
    setErrors({})
    setSubmitting(false)
  }, [open, initialData])

  useEffect(() => {
    if (!open) return

    if (titleRef.current) titleRef.current.value = initialData?.title ?? ""
    if (yearRef.current) yearRef.current.value = String(initialData?.year ?? new Date().getFullYear())
    if (durationRef.current) durationRef.current.value = parseDurationMins(initialData?.duration)
    if (descriptionRef.current) descriptionRef.current.value = initialData?.description ?? ""
    if (directorRef.current) directorRef.current.value = initialData?.director ?? ""
    if (badgeRef.current) badgeRef.current.value = initialData?.badge ?? ""
    if (castRef.current) castRef.current.value = initialData?.cast?.join(", ") ?? ""
    if (seasonsRef.current) seasonsRef.current.value = initialData?.seasons ? String(initialData.seasons) : ""
    if (episodesCountRef.current) {
      episodesCountRef.current.value = initialData?.episodes ? String(initialData.episodes) : ""
    }
  }, [open, resetKey, initialData])

  const handleEpisodeUpdate = useCallback(
    (index: number, field: keyof EpisodeEntry, value: unknown) => {
      setEpisodeList((prev) => prev.map((ep, i) => (i === index ? { ...ep, [field]: value } : ep)))
    },
    []
  )
  const handleEpisodeRemove = useCallback((index: number) => {
    setEpisodeList((prev) => prev.filter((_, i) => i !== index))
  }, [])
  const toggleGenre = useCallback((g: Genre) => {
    setGenre((prev) => (prev.includes(g) ? prev.filter((x) => x !== g) : [...prev, g]))
  }, [])

  // ── Submit ─────────────────────────────────────────────────────────────────
  const handleSubmit = async () => {
    if (submitting) return
    const title = titleRef.current?.value.trim() ?? ""
    const year = parseInt(yearRef.current?.value ?? "") || new Date().getFullYear()
    const durationMins = parseInt(durationRef.current?.value ?? "") || 0
    const description = descriptionRef.current?.value.trim() ?? ""
    const director = directorRef.current?.value.trim() || undefined
    const badge = badgeRef.current?.value.trim() || undefined
    const cast = (castRef.current?.value ?? "").split(",").map((s) => s.trim()).filter(Boolean)
    const seasons = parseInt(seasonsRef.current?.value ?? "") || undefined
    const totalEpisodes = parseInt(episodesCountRef.current?.value ?? "") || undefined

    const errs: Record<string, string> = {}
    if (!title) errs.title = "El titulo es requerido"
    if (!durationMins) errs.duration = "Requerida"
    if (!poster) errs.poster = "El poster es requerido"
    if (!backdrop) errs.backdrop = "La imagen de fondo es requerida"
    if (!description) errs.description = "La descripcion es requerida"
    if (genre.length === 0) errs.genre = "Selecciona al menos un genero"
    if (Object.keys(errs).length > 0) { setErrors(errs); return }

    setSubmitting(true)
    setErrors({})
    try {
      await onSubmit({
        title,
        year,
        duration: `${durationMins} min`,
        poster,
        backdrop,
        rating: initialData?.rating ?? 0,
        votes: initialData?.votes ?? 0,
        badge,
        genre,
        description,
        director,
        cast,
        maturityRating,
        type,
        seasons,
        episodes: totalEpisodes,
        videoUrl: type === "movie" ? videoUrl : undefined,
        episodeList: type === "series" && episodeList.length > 0 ? episodeList : undefined,
      })
      onClose()
    } catch (error) {
      setErrors({
        submit: error instanceof Error ? error.message : "No se pudo guardar el contenido",
      })
    } finally {
      setSubmitting(false)
    }
  }

  const TypeIcon = type === "movie" ? Film : Tv

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Backdrop — solid, no blur (perf) */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/70"
          />

          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ duration: 0.15 }}
            className="relative z-10 flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-2xl"
          >
            {/* Header */}
            <div className="flex shrink-0 items-center gap-3 border-b border-border px-6 py-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                <TypeIcon className="h-5 w-5 text-primary" />
              </div>
              <div className="flex-1">
                <h2 className="text-base font-bold text-foreground">
                  {initialData ? "Editar" : "Agregar"} {type === "movie" ? "Pelicula" : "Serie"}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {initialData
                    ? "Actualiza los metadatos del contenido"
                    : "Completa los campos para agregar nuevo contenido"}
                </p>
              </div>
              <Button variant="ghost" size="icon-sm" type="button" onClick={onClose}>
                <X className="h-4 w-4" />
              </Button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto">
              <div key={resetKey} className="space-y-7 px-6 py-6">

                {/* ── Informacion general ── */}
                <Section title="Informacion general" description="Datos basicos del titulo">
                  <div>
                    <label className={labelCls}>Titulo *</label>
                    <Input
                      ref={titleRef}
                      defaultValue={initialData?.title ?? ""}
                      placeholder={type === "movie" ? "Ej: Codigo Quetzal" : "Ej: Horizontes"}
                      aria-invalid={!!errors.title}
                    />
                    {errors.title && <p className="mt-1 text-xs text-destructive">{errors.title}</p>}
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className={labelCls}>Año *</label>
                      <Input
                        ref={yearRef}
                        type="number"
                        defaultValue={initialData?.year ?? new Date().getFullYear()}
                        min={1900}
                        max={2100}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>
                        {type === "movie" ? "Duracion *" : "Por episodio *"}
                      </label>
                      <div className="relative">
                        <Input
                          ref={durationRef}
                          type="number"
                          defaultValue={parseDurationMins(initialData?.duration)}
                          placeholder="120"
                          min={1}
                          className="pr-10"
                          aria-invalid={!!errors.duration}
                        />
                        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-muted-foreground">
                          min
                        </span>
                      </div>
                      {errors.duration && <p className="mt-1 text-xs text-destructive">{errors.duration}</p>}
                    </div>
                    <div>
                      <label className={labelCls}>Clasificacion</label>
                      <select
                        value={maturityRating}
                        onChange={(e) => setMaturityRating(e.target.value)}
                        className="h-9 w-full rounded-3xl border border-transparent bg-input/50 px-3 text-sm text-foreground outline-none transition-[color,box-shadow,background-color] focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30"
                      >
                        {MATURITY_RATINGS.map((r) => (
                          <option key={r} value={r} className="bg-popover text-popover-foreground">{r}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {type === "series" && (
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className={labelCls}>Temporadas</label>
                        <Input ref={seasonsRef} type="number" defaultValue={initialData?.seasons ?? ""} min={1} />
                      </div>
                      <div>
                        <label className={labelCls}>Episodios totales</label>
                        <Input ref={episodesCountRef} type="number" defaultValue={initialData?.episodes ?? ""} min={1} />
                      </div>
                    </div>
                  )}

                  <div>
                    <label className={labelCls}>Descripcion *</label>
                    <textarea
                      ref={descriptionRef}
                      defaultValue={initialData?.description ?? ""}
                      rows={4}
                      className="w-full resize-none rounded-2xl border border-transparent bg-input/50 px-3.5 py-2.5 text-sm text-foreground outline-none placeholder:text-muted-foreground transition-[color,box-shadow,background-color] focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 aria-invalid:border-destructive"
                      placeholder="Sinopsis del contenido..."
                      aria-invalid={!!errors.description}
                    />
                    {errors.description && <p className="mt-1 text-xs text-destructive">{errors.description}</p>}
                  </div>
                </Section>

                <div className="h-px bg-border" />

                {/* ── Categorizacion ── */}
                <Section title="Categorizacion" description="Generos, equipo y reparto">
                  <div>
                    <label className="mb-2 block text-xs font-semibold text-foreground">Generos *</label>
                    <div className="flex flex-wrap gap-2">
                      {GENRES.map(([key, label]) => {
                        const active = genre.includes(key)
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => toggleGenre(key)}
                            className={cn(
                              "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                              active
                                ? "border-primary bg-primary text-primary-foreground"
                                : "border-border bg-transparent text-muted-foreground hover:border-primary/40 hover:text-foreground"
                            )}
                          >
                            {label}
                          </button>
                        )
                      })}
                    </div>
                    {errors.genre && <p className="mt-1.5 text-xs text-destructive">{errors.genre}</p>}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls}>Director</label>
                      <Input ref={directorRef} defaultValue={initialData?.director ?? ""} placeholder="Nombre del director" />
                    </div>
                    <div>
                      <label className={labelCls}>
                        Badge <span className="font-normal text-muted-foreground">(opcional)</span>
                      </label>
                      <Input ref={badgeRef} defaultValue={initialData?.badge ?? ""} placeholder="Ej: Estreno, Top 10" />
                    </div>
                  </div>

                  <div>
                    <label className={labelCls}>
                      Reparto <span className="font-normal text-muted-foreground">(separado por comas)</span>
                    </label>
                    <Input ref={castRef} defaultValue={initialData?.cast?.join(", ") ?? ""} placeholder="Actor 1, Actor 2, Actor 3" />
                  </div>
                </Section>

                <div className="h-px bg-border" />

                {/* ── Multimedia ── */}
                <Section
                  title="Multimedia"
                  description={type === "movie" ? "Links de imagenes y video del titulo" : "Links de imagenes y episodios"}
                >
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls}>Link del poster *</label>
                      <Input
                        type="url"
                        value={poster}
                        onChange={(e) => setPoster(e.target.value)}
                        placeholder="https://..."
                        aria-invalid={!!errors.poster}
                      />
                      {errors.poster && <p className="mt-1 text-xs text-destructive">{errors.poster}</p>}
                    </div>
                    <div>
                      <label className={labelCls}>Link de imagen de fondo *</label>
                      <Input
                        type="url"
                        value={backdrop}
                        onChange={(e) => setBackdrop(e.target.value)}
                        placeholder="https://..."
                        aria-invalid={!!errors.backdrop}
                      />
                      {errors.backdrop && <p className="mt-1 text-xs text-destructive">{errors.backdrop}</p>}
                    </div>
                  </div>

                  {type === "movie" && (
                    <div>
                      <label className={labelCls}>Link del video</label>
                      <Input
                        type="url"
                        value={videoUrl}
                        onChange={(e) => setVideoUrl(e.target.value)}
                        placeholder="https://..."
                      />
                    </div>
                  )}

                  {type === "series" && (
                    <div className="space-y-3">
                      <label className={labelCls}>Episodios</label>
                      {episodeList.length === 0 && (
                        <p className="rounded-2xl border border-dashed border-border py-6 text-center text-xs text-muted-foreground">
                          No hay episodios aun. Agrega el primero.
                        </p>
                      )}
                      {episodeList.map((ep, i) => (
                        <EpisodeItem
                          key={i}
                          episode={ep}
                          index={i}
                          onUpdate={handleEpisodeUpdate}
                          onRemove={handleEpisodeRemove}
                        />
                      ))}
                      <Button
                        type="button"
                        variant="outline"
                        className="w-full"
                        onClick={() =>
                          setEpisodeList((prev) => [
                            ...prev,
                            { season: 1, episode: prev.length + 1, title: "", videoUrl: "" },
                          ])
                        }
                      >
                        <Plus className="h-4 w-4" />
                        Agregar episodio
                      </Button>
                    </div>
                  )}
                </Section>
              </div>
            </div>

            {/* Footer */}
            <div className="flex shrink-0 items-center justify-end gap-3 border-t border-border px-6 py-4">
              {errors.submit && (
                <p className="mr-auto max-w-xs text-sm text-destructive">{errors.submit}</p>
              )}
              <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
              <Button type="button" onClick={handleSubmit} disabled={submitting}>
                <LinkIcon className="h-4 w-4" />
                {submitting ? "Guardando..." : initialData ? "Guardar cambios" : "Agregar contenido"}
              </Button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
