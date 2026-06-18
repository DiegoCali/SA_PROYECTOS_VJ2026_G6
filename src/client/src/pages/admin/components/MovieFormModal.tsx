import { memo, useCallback, useEffect, useRef, useState } from "react"
import {
  X,
  Link as LinkIcon,
  Film,
  Tv,
  Plus,
  Trash2,
  Upload,
  Loader2,
} from "lucide-react"
import { motion, AnimatePresence } from "framer-motion"
import type { Movie, Genre, EpisodeEntry } from "@/types/movie"
import { GENRE_LABELS } from "@/types/movie"
import { uploadMedia, type MediaKind } from "@/api/admin.api"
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

// ─── EpisodeItem (memoized) ───────────────────────────────────────────────────

const EpisodeItem = memo(function EpisodeItem({
  episode,
  index,
  onUpdate,
  onRemove,
  onDurationDetected,
}: {
  episode: EpisodeEntry
  index: number
  onUpdate: (index: number, field: keyof EpisodeEntry, value: unknown) => void
  onRemove: (index: number) => void
  onDurationDetected?: (secs: number) => void
}) {
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    if (onDurationDetected) {
      const secs = await detectVideoDuration(file)
      if (secs > 0) onDurationDetected(secs)
    }
    setUploading(true)
    setUploadError(null)
    try {
      const { url } = await uploadMedia(file, "video")
      onUpdate(index, "videoUrl", url)
    } catch (err: unknown) {
      setUploadError(err instanceof Error ? err.message : "Error al subir")
    } finally {
      setUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ""
    }
  }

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
          <label className={labelCls}>Video del episodio</label>
          <div className="flex items-center gap-2">
            <input ref={fileInputRef} type="file" accept="video/*" className="hidden" onChange={handleFileChange} />
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 shrink-0 text-xs"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
            >
              {uploading ? <Loader2 className="mr-1.5 h-3 w-3 animate-spin" /> : <Upload className="mr-1.5 h-3 w-3" />}
              {uploading ? "Subiendo…" : "Subir video"}
            </Button>
            <Input
              type="url"
              value={episode.videoUrl}
              onChange={(e) => onUpdate(index, "videoUrl", e.target.value)}
              placeholder="URL del video"
              className="h-8 text-xs"
            />
          </div>
          {episode.videoUrl && !uploading && (
            <p className="mt-1 truncate text-[10px] text-muted-foreground">{episode.videoUrl}</p>
          )}
          {uploadError && <p className="mt-1 text-[10px] text-destructive">{uploadError}</p>}
        </div>
      </div>
    </div>
  )
})

// ─── Video duration helper ────────────────────────────────────────────────────

function detectVideoDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const video = document.createElement('video')
    video.preload = 'metadata'
    video.onloadedmetadata = () => { resolve(video.duration); URL.revokeObjectURL(url) }
    video.onerror = () => { resolve(0); URL.revokeObjectURL(url) }
    video.src = url
  })
}

// ─── Media upload field ───────────────────────────────────────────────────────

function MediaUploadField({
  label,
  value,
  onChange,
  kind,
  accept,
  preview,
  error,
  onDurationDetected,
}: {
  label: string
  value: string
  onChange: (url: string) => void
  kind: MediaKind
  accept: string
  preview: "image" | "video"
  error?: string
  onDurationDetected?: (secs: number) => void
}) {
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (onDurationDetected && file.type.startsWith('video/')) {
      const secs = await detectVideoDuration(file)
      if (secs > 0) onDurationDetected(secs)
    }
    setUploading(true)
    setUploadError(null)
    try {
      const { url } = await uploadMedia(file, kind)
      onChange(url)
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Error al subir")
    } finally {
      setUploading(false)
      if (inputRef.current) inputRef.current.value = ""
    }
  }

  return (
    <div>
      <label className={labelCls}>{label}</label>
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            className="shrink-0"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
          >
            {uploading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Upload className="h-4 w-4" />
            )}
            {uploading ? "Subiendo..." : "Subir archivo"}
          </Button>
          <input
            ref={inputRef}
            type="file"
            accept={accept}
            className="hidden"
            onChange={handleFile}
          />
          <Input
            type="url"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="https://... o sube un archivo"
            aria-invalid={!!error}
          />
        </div>

        {value && preview === "image" && (
          <img
            src={value}
            alt={label}
            className="h-24 w-auto rounded-lg border border-border object-cover"
          />
        )}
        {value && preview === "video" && (
          <video
            src={value}
            className="h-24 w-auto rounded-lg border border-border"
            controls
            preload="metadata"
            onLoadedMetadata={(e) => {
              const s = e.currentTarget.duration
              if (s > 0 && onDurationDetected) onDurationDetected(s)
            }}
          />
        )}

        {uploadError && <p className="text-xs text-destructive">{uploadError}</p>}
        {error && <p className="text-xs text-destructive">{error}</p>}
      </div>
    </div>
  )
}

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
  const [durationSecs, setDurationSecs] = useState(0)
  const [episodeList, setEpisodeList] = useState<EpisodeEntry[]>([])
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)
  const [resetKey, setResetKey] = useState(0)

  // ── Uncontrolled refs ──────────────────────────────────────────────────────
  const titleRef = useRef<HTMLInputElement>(null)
  const yearRef = useRef<HTMLInputElement>(null)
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
    setDurationSecs(parseInt(initialData?.duration || "0") || 0)
    setEpisodeList(initialData?.episodeList ?? [])
    setErrors({})
    setSubmitting(false)
  }, [open, initialData])

  useEffect(() => {
    if (!open) return

    if (titleRef.current) titleRef.current.value = initialData?.title ?? ""
    if (yearRef.current) yearRef.current.value = String(initialData?.year ?? new Date().getFullYear())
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
    const description = descriptionRef.current?.value.trim() ?? ""
    const director = directorRef.current?.value.trim() || undefined
    const badge = badgeRef.current?.value.trim() || undefined
    const cast = (castRef.current?.value ?? "").split(",").map((s) => s.trim()).filter(Boolean)
    const seasons = parseInt(seasonsRef.current?.value ?? "") || undefined
    const totalEpisodes = parseInt(episodesCountRef.current?.value ?? "") || undefined

    const errs: Record<string, string> = {}
    if (!title) errs.title = "El titulo es requerido"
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
        duration: String(durationSecs),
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

                  <div className="grid grid-cols-2 gap-3">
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
                  <div className="grid grid-cols-1 gap-4">
                    <MediaUploadField
                      label="Poster *"
                      value={poster}
                      onChange={setPoster}
                      kind="poster"
                      accept="image/*"
                      preview="image"
                      error={errors.poster}
                    />
                    <MediaUploadField
                      label="Imagen de fondo *"
                      value={backdrop}
                      onChange={setBackdrop}
                      kind="backdrop"
                      accept="image/*"
                      preview="image"
                      error={errors.backdrop}
                    />
                  </div>

                  {type === "movie" && (
                    <MediaUploadField
                      label="Video"
                      value={videoUrl}
                      onChange={setVideoUrl}
                      kind="video"
                      accept="video/*"
                      preview="video"
                      onDurationDetected={(secs) => setDurationSecs(Math.round(secs))}
                    />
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
                          onDurationDetected={(secs) => {
                            if (!durationSecs) setDurationSecs(Math.round(secs))
                          }}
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
