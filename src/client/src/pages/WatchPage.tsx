import { useParams, Link, useSearchParams } from "react-router-dom"
import {
  ChevronLeft,
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize,
  RotateCcw,
  RotateCw,
  X,
  Check,
  ChevronUp,
  ListVideo,
  Users,
  Copy,
  StopCircle,
  Download,
  LockKeyhole,
} from "lucide-react"
import { useState, useRef, useEffect, useCallback, useMemo } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Slider } from "@/components/ui/slider"
import { cn } from "@/lib/utils"
import { getMovieById } from "@/api/movies.api"
import { useHistory } from "@/contexts/HistoryContext"
import { getEpisodesForSeason } from "@/lib/utils"
import type { Movie } from "@/types/movie"
import { useWatchParty, type PlaybackState } from "@/lib/useWatchParty"
import { useAuth } from "@/contexts/AuthContext"
import { usePremiumStatus } from "@/hooks/usePremiumStatus"
import {
  downloadVideo,
  buildDownloadId,
  getDownloadsByContent,
} from "@/lib/downloads"
import { checkParentalAccess } from "@/api/auth.api"

// ─── Helpers ─────────────────────────────────────────────────────────────────

const TEST_VIDEO_URL =
  "https://download.blender.org/peach/bigbuckbunny_movies/BigBuckBunny_320x180.mp4"

// ─── Component ────────────────────────────────────────────────────────────────

type Quality = "1080p" | "720p" | "480p" | "Auto"

export default function WatchPage() {
  const { id } = useParams<{ id: string }>()
  const { updateProgress, getProgress } = useHistory()
  const { activeProfile } = useAuth()
  const [movie, setMovie] = useState<Movie | undefined>(undefined)
  const [isMovieLoading, setIsMovieLoading] = useState(true)

  useEffect(() => {
    if (!id) return
    const fetchMovie = async () => {
      setIsMovieLoading(true)
      try {
        const result = await getMovieById(id)
        setMovie(result)
      } finally {
        setIsMovieLoading(false)
      }
    }
    void fetchMovie()
  }, [id])

  const [isPlaying, setIsPlaying] = useState(false)
  const [parentalState, setParentalState] = useState<"checking" | "allowed" | "blocked">("checking")
  const [parentalPin, setParentalPin] = useState("")
  const [parentalError, setParentalError] = useState("")
  const [isMuted, setIsMuted] = useState(false)
  const [volume, setVolume] = useState(80)
  const [progress, setProgress] = useState(0)
  const [duration, setDuration] = useState(0)
  const [showControls, setShowControls] = useState(true)
  const [season, setSeason] = useState(1)
  const [episode, setEpisode] = useState(1)
  const [showResumeModal, setShowResumeModal] = useState(false)
  const [savedProgress, setSavedProgress] = useState<number | null>(null)
  const [savedTimeSec, setSavedTimeSec] = useState(0)
  const [quality, setQuality] = useState<Quality>("1080p")
  const [showEpisodePanel, setShowEpisodePanel] = useState(false)
  const [panelView, setPanelView] = useState<"episodes" | "seasons">("episodes")
  const [centerFlash, setCenterFlash] = useState<"play" | "pause" | null>(null)
  const [showVolumeSlider, setShowVolumeSlider] = useState(false)
  const [showQualityMenu, setShowQualityMenu] = useState(false)
  const [flashKey, setFlashKey] = useState(0)

  const controlsTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const progressRef = useRef(0)
  const currentTimeRef = useRef(0)
  const durationRef = useRef(0)
  const videoRef = useRef<HTMLVideoElement>(null)
  const pendingSeekRef = useRef<number | null>(null)

  // ── Watch Party ─────────────────────────────────────────────────────────
  const [searchParams] = useSearchParams()
  const partyCodeFromUrl = searchParams.get("party")
  const isGuestMode = !!partyCodeFromUrl
  const { isPremium } = usePremiumStatus()
  const [showPartyPanel, setShowPartyPanel] = useState(false)
  const [partyNotice, setPartyNotice] = useState<string | null>(null)
  const [downloadingEp, setDownloadingEp] = useState(false)
  const [isDownloaded, setIsDownloaded] = useState(false)
  const [copied, setCopied] = useState(false)
  const [needsResumeTap, setNeedsResumeTap] = useState(false)
  const lockedRef = useRef(false)
  const lastPlaybackRef = useRef<PlaybackState | null>(null)

  // Aplica el estado de reproducción del anfitrión sobre el <video> del invitado,
  // corrigiendo el drift solo si supera ~1.5s para evitar micro-saltos.
  // Se guarda siempre en lastPlaybackRef (aunque el <video> aún no exista) para
  // poder re-aplicarlo en cuanto el reproductor esté listo o tras un autoplay bloqueado.
  const applySync = useCallback((playback: PlaybackState) => {
    lastPlaybackRef.current = playback
    const video = videoRef.current
    if (!video) return
    const elapsed = playback.isPlaying
      ? (Date.now() - Number(playback.serverTimeMs)) / 1000
      : 0
    const target = playback.currentTimeSec + elapsed
    setIsPlaying(playback.isPlaying)
    if (!isFinite(target)) return
    if (video.readyState < 1 /* HAVE_METADATA */) {
      // El <video> aún no cargó metadata (típico justo tras un F5/montaje): posponer
      // el seek hasta que esté listo, en vez de escribirlo ahora y perderlo.
      video.addEventListener(
        "loadedmetadata",
        () => {
          video.currentTime = target
        },
        { once: true }
      )
      return
    }
    if (Math.abs(video.currentTime - target) > 1.5) {
      video.currentTime = target
    }
  }, [])

  const handlePartyClosed = useCallback((reason: string) => {
    setPartyNotice(
      reason === "host_ended"
        ? "El anfitrión terminó la Watch Party."
        : "La Watch Party se cerró porque el anfitrión salió."
    )
    setIsPlaying(false)
    setNeedsResumeTap(false)
    setShowPartyPanel(false)
  }, [])

  const {
    role,
    code: partyCode,
    memberCount,
    error: partyError,
    createParty,
    joinParty,
    sendPlayback,
    sendHeartbeat,
    endParty,
  } = useWatchParty({ onSync: applySync, onClosed: handlePartyClosed })

  // Los invitados no controlan la reproducción (modo espejo).
  useEffect(() => {
    lockedRef.current = role === "guest"
    if (role !== "guest") setNeedsResumeTap(false)
  }, [role])

  // Verificar si el contenido/episodio actual ya está descargado
  useEffect(() => {
    if (!isPremium || !id || !activeProfile) return
    getDownloadsByContent(id, activeProfile.id)
      .then((entries) => {
        const match = movie?.type === "series"
          ? entries.some((e) => e.season === season && e.episode === episode)
          : entries.length > 0
        setIsDownloaded(match)
      })
      .catch(() => {})
  }, [isPremium, id, activeProfile, movie?.type, season, episode])

  const handleDownload = async () => {
    if (!movie || !id || !activeProfile) return
    setDownloadingEp(true)
    try {
      const videoUrl = activeVideoUrl === TEST_VIDEO_URL
        ? movie.videoUrl ?? movie.videoUrls?.["1080p"] ?? movie.videoUrls?.["720p"]
        : activeVideoUrl
      if (!videoUrl || videoUrl === TEST_VIDEO_URL) return
      const downloadId = buildDownloadId(activeProfile.id, id, season, episode)
      await downloadVideo(
        videoUrl,
        {
          id: downloadId,
          profileId: activeProfile.id,
          contentId: id,
          title: movie.title,
          posterUrl: movie.poster,
          type: movie.type,
          season: movie.type === "series" ? season : undefined,
          episode: movie.type === "series" ? episode : undefined,
          episodeTitle: movie.type === "series" ? `Episodio ${episode}` : undefined,
          downloadedAt: Date.now(),
          size: 0,
        },
        activeProfile.id
      )
      setIsDownloaded(true)
    } catch (err) {
      console.error("Error al descargar:", err)
    } finally {
      setDownloadingEp(false)
    }
  }

  // Auto-unirse si llegamos por un enlace de invitación.
  useEffect(() => {
    if (!partyCodeFromUrl || role) return
    void joinParty(partyCodeFromUrl).then((ack) => {
      if (ack?.playback) applySync(ack.playback as PlaybackState)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [partyCodeFromUrl])

  // Invitado: si la sala respondió antes de que el <video> existiera (carrera con la
  // carga asíncrona de la película), re-aplicar el último playback conocido en cuanto
  // el reproductor esté listo, para no arrancar desde el principio.
  useEffect(() => {
    if (role !== "guest" || !movie) return
    if (lastPlaybackRef.current) applySync(lastPlaybackRef.current)
  }, [role, movie, applySync])

  // Anfitrión: emite el estado al cambiar play/pausa (y al crear la sala).
  useEffect(() => {
    if (role !== "host") return
    sendPlayback(isPlaying, videoRef.current?.currentTime ?? 0)
  }, [isPlaying, role, sendPlayback])

  // Anfitrión: heartbeat periódico para corregir drift acumulado.
  useEffect(() => {
    if (role !== "host") return
    const interval = setInterval(() => {
      const video = videoRef.current
      if (video) sendHeartbeat(!video.paused, video.currentTime)
    }, 2000)
    return () => clearInterval(interval)
  }, [role, sendHeartbeat])

  // Anfitrión: emite tras cualquier seek (slider, skip ±10s, teclado).
  const handleSeeked = useCallback(() => {
    if (role !== "host") return
    const video = videoRef.current
    if (video) sendPlayback(!video.paused, video.currentTime)
  }, [role, sendPlayback])

  const handleStartParty = useCallback(async () => {
    if (!id) return
    const code = await createParty(id)
    if (code) {
      setShowPartyPanel(true)
    } else {
      setPartyNotice("No se pudo iniciar la Watch Party. Verifica que tu plan Premium esté activo.")
    }
  }, [id, createParty])

  useEffect(() => {
    if (!movie?.id) return
    let cancelled = false
    setParentalState("checking")
    setParentalError("")
    setParentalPin("")
    setIsPlaying(false)

    void checkParentalAccess(movie.id)
      .then((response) => {
        if (cancelled) return
        if (response.allowed) {
          setParentalState("allowed")
          return
        }
        setParentalState("blocked")
        setParentalError(response.errorMessage || "PIN parental requerido")
      })
      .catch((error) => {
        if (cancelled) return
        setParentalState("blocked")
        setParentalError(error instanceof Error ? error.message : "Control parental rechazado")
      })

    return () => {
      cancelled = true
    }
  }, [movie?.id, activeProfile?.id])

  const handleParentalUnlock = useCallback(async () => {
    if (!movie?.id) return
    if (!/^\d{4}$/.test(parentalPin)) {
      setParentalError("El PIN debe tener 4 digitos")
      return
    }

    try {
      const response = await checkParentalAccess(movie.id, parentalPin)
      if (response.allowed) {
        setParentalState("allowed")
        setParentalError("")
        setParentalPin("")
        return
      }
      setParentalError(response.errorMessage || "PIN parental incorrecto")
    } catch (error) {
      setParentalError(error instanceof Error ? error.message : "Control parental rechazado")
    }
  }, [movie?.id, parentalPin])

  const inviteLink = useMemo(() => {
    if (!partyCode || !id) return ""
    return `${window.location.origin}/ver/${id}?party=${partyCode}`
  }, [partyCode, id])

  const handleCopyInvite = useCallback(() => {
    if (!inviteLink) return
    void navigator.clipboard.writeText(inviteLink).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    })
  }, [inviteLink])

  // ── Load saved progress ───────────────────────────────────────────────────

  useEffect(() => {
    if (movie && !isGuestMode) {
      const saved = getProgress(movie.id)
      if (saved && saved.progress > 5 && saved.progress < 95) {
        setSavedProgress(saved.progress)
        setSavedTimeSec(saved.currentTimeSec ?? 0)
        setShowResumeModal(true)
        if (saved.season) setSeason(saved.season)
        if (saved.episode) setEpisode(saved.episode)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [movie])

  // ── Sync play/pause with video ────────────────────────────────────────────

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    if (isPlaying) {
      video.play().catch(() => {
        // El navegador bloqueó el autoplay (típico tras un F5, sin gesto de usuario
        // reciente). Para el invitado, que no tiene controles de play visibles,
        // mostramos un overlay para que un click real desbloquee la reproducción.
        if (role === "guest") setNeedsResumeTap(true)
        setIsPlaying(false)
      })
    } else {
      video.pause()
    }
  }, [isPlaying, role])

  // Invitado: reanuda manualmente tras un autoplay bloqueado (gesto real de usuario)
  // y corrige el drift acumulado mientras estuvo pausado.
  const handleResumeTap = useCallback(() => {
    const video = videoRef.current
    if (!video) return
    video
      .play()
      .then(() => {
        setNeedsResumeTap(false)
        if (lastPlaybackRef.current) {
          applySync(lastPlaybackRef.current)
        } else {
          setIsPlaying(true)
        }
      })
      .catch(() => {
        // Sigue bloqueado; el overlay permanece para reintentar.
      })
  }, [applySync])

  // ── Sync volume/mute with video ───────────────────────────────────────────

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    video.volume = volume / 100
    video.muted = isMuted
  }, [volume, isMuted])

  // ── Video event handlers ──────────────────────────────────────────────────

  const handleLoadedMetadata = useCallback(() => {
    const video = videoRef.current
    if (!video) return
    setDuration(video.duration)
    durationRef.current = video.duration
    if (pendingSeekRef.current !== null) {
      video.currentTime = (pendingSeekRef.current / 100) * video.duration
      pendingSeekRef.current = null
    }
  }, [])

  const handleTimeUpdate = useCallback(() => {
    const video = videoRef.current
    if (!video || !video.duration) return
    const pct = (video.currentTime / video.duration) * 100
    setProgress(pct)
    progressRef.current = pct
    currentTimeRef.current = video.currentTime
    durationRef.current = video.duration
  }, [])

  const handleEnded = useCallback(() => {
    setIsPlaying(false)
    setProgress(100)
    progressRef.current = 100
  }, [])

  // ── Resume / start over ───────────────────────────────────────────────────

  const handleResume = () => {
    if (savedProgress !== null) {
      const video = videoRef.current
      if (video && video.duration > 0) {
        video.currentTime = (savedProgress / 100) * video.duration
      } else {
        pendingSeekRef.current = savedProgress
      }
      setProgress(savedProgress)
      progressRef.current = savedProgress
    }
    setShowResumeModal(false)
    setIsPlaying(true)
  }

  const handleStartOver = () => {
    if (videoRef.current) videoRef.current.currentTime = 0
    setProgress(0)
    progressRef.current = 0
    setShowResumeModal(false)
    setIsPlaying(true)
  }

  // ── Persist progress ──────────────────────────────────────────────────────

  useEffect(() => {
    const saveInterval = setInterval(() => {
      if (movie && progressRef.current > 0 && currentTimeRef.current > 0) {
        updateProgress(
          movie.id,
          progressRef.current,
          Math.floor(currentTimeRef.current),
          durationRef.current || 0,
          movie.type === "series" ? season : undefined,
          movie.type === "series" ? episode : undefined
        )
      }
    }, 5000)

    return () => {
      clearInterval(saveInterval)
      if (
        movie &&
        progressRef.current > 0 &&
        currentTimeRef.current > 0
      ) {
        updateProgress(
          movie.id,
          progressRef.current,
          Math.floor(currentTimeRef.current),
          durationRef.current || 0,
          movie.type === "series" ? season : undefined,
          movie.type === "series" ? episode : undefined
        )
      }
    }
  }, [movie, season, episode, updateProgress])

  // ── Active video URL (changes with quality selection) ────────────────────

  const activeVideoUrl = useMemo(() => {
    if (movie?.type === "series") {
      const currentEp = movie.episodeList?.find(
        (ep) => ep.season === season && ep.episode === episode
      )
      if (currentEp?.videoUrl) return currentEp.videoUrl
    }
    if (quality !== "Auto") {
      return movie?.videoUrls?.[quality as "1080p" | "720p" | "480p"] ?? movie?.videoUrl ?? TEST_VIDEO_URL
    }
    return movie?.videoUrl ?? TEST_VIDEO_URL
  }, [movie, season, episode, quality])

  const handleQualityChange = useCallback(
    (q: Quality) => {
      const video = videoRef.current
      const savedTime = video?.currentTime ?? 0
      setQuality(q)
      setShowQualityMenu(false)
      if (savedTime > 0 && duration > 0) {
        pendingSeekRef.current = (savedTime / duration) * 100
      }
    },
    [duration]
  )

  // ── Controls visibility ───────────────────────────────────────────────────

  const handleMouseMove = useCallback(() => {
    setShowControls(true)
    if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current)
    controlsTimeoutRef.current = setTimeout(() => {
      if (isPlaying) setShowControls(false)
    }, 3000)
  }, [isPlaying])

  // ── Play/pause + flash ────────────────────────────────────────────────────

  const togglePlay = useCallback(() => {
    if (lockedRef.current) return
    setIsPlaying((p) => {
      const next = !p
      setCenterFlash(next ? "play" : "pause")
      setFlashKey((k) => k + 1)
      setTimeout(() => setCenterFlash(null), 500)
      return next
    })
  }, [])

  // ── Skip ±10s ─────────────────────────────────────────────────────────────

  const skipBack = useCallback(() => {
    if (lockedRef.current) return
    const video = videoRef.current
    if (!video) return
    video.currentTime = Math.max(0, video.currentTime - 10)
  }, [])

  const skipFwd = useCallback(() => {
    if (lockedRef.current) return
    const video = videoRef.current
    if (!video || !isFinite(video.duration)) return
    video.currentTime = Math.min(video.duration, video.currentTime + 10)
  }, [])

  // ── Keyboard shortcuts ────────────────────────────────────────────────────

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return
      if (e.code === "Space") {
        e.preventDefault()
        togglePlay()
      }
      if (e.code === "ArrowRight") skipFwd()
      if (e.code === "ArrowLeft") skipBack()
      if (e.code === "KeyM") setIsMuted((m) => !m)
      if (e.code === "KeyF") document.documentElement.requestFullscreen?.()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [togglePlay, skipFwd, skipBack])

  // ── Format time ───────────────────────────────────────────────────────────

  function formatResumeTime(secs: number): string {
    if (secs <= 0) return "0s"
    const m = Math.floor(secs / 60)
    const s = secs % 60
    if (m > 0 && s > 0) return `${m}min ${s}s`
    if (m > 0) return `${m}min`
    return `${s}s`
  }

  const formatTime = (percent: number) => {
    const secs = Math.floor((percent / 100) * duration)
    const h = Math.floor(secs / 3600)
    const m = Math.floor((secs % 3600) / 60)
    const s = secs % 60
    if (h > 0)
      return `${h}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`
    return `${m}:${s.toString().padStart(2, "0")}`
  }

  // ── Not found ─────────────────────────────────────────────────────────────

  if (isMovieLoading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-black">
        <h1 className="text-2xl font-bold text-white">Cargando contenido...</h1>
      </div>
    )
  }

  if (!movie) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-black">
        <h1 className="text-2xl font-bold text-white">
          Contenido no encontrado
        </h1>
        <Button asChild className="mt-4">
          <Link to="/catalogo">Volver al inicio</Link>
        </Button>
      </div>
    )
  }

  if (parentalState !== "allowed") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-black px-4">
        <div className="w-full max-w-sm rounded-xl border border-border bg-card p-6 text-center shadow-2xl">
          <LockKeyhole className="mx-auto mb-4 h-9 w-9 text-muted-foreground" />
          <h1 className="mb-2 text-xl font-bold text-foreground">
            Control parental
          </h1>
          <p className="mb-5 text-sm text-muted-foreground">
            {parentalState === "checking"
              ? "Validando perfil..."
              : parentalError || "PIN parental requerido"}
          </p>
          {parentalState === "blocked" && !parentalError.toLowerCase().includes("configura") && (
            <div className="space-y-3">
              <Input
                value={parentalPin}
                onChange={(e) => setParentalPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                inputMode="numeric"
                type="password"
                maxLength={4}
                placeholder="PIN de 4 digitos"
                className="text-center tracking-[0.4em]"
                onKeyDown={(e) => {
                  if (e.key === "Enter") void handleParentalUnlock()
                }}
              />
              <Button className="w-full" onClick={() => void handleParentalUnlock()}>
                Desbloquear
              </Button>
            </div>
          )}
          <Button asChild variant="outline" className="mt-3 w-full">
            <Link to={`/pelicula/${movie.id}`}>Volver</Link>
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div
      className="relative h-screen w-full overflow-hidden bg-black"
      onMouseMove={handleMouseMove}
    >
      {/* ── Watch Party: banner del invitado ──────────────────────────────── */}
      {role === "guest" && (
        <div className="pointer-events-none absolute top-20 left-1/2 z-40 -translate-x-1/2">
          <div className="flex items-center gap-2 rounded-full border border-white/15 bg-black/70 px-3 py-1.5 text-xs text-white/90 backdrop-blur-sm">
            <Users className="h-3.5 w-3.5" />
            <span>Watch Party · controlado por el anfitrión · {memberCount}</span>
          </div>
        </div>
      )}

      {/* ── Watch Party: panel de invitación / control ────────────────────── */}
      {showPartyPanel && role && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
          <div className="mx-4 w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-xl font-bold text-foreground">
                <Users className="h-5 w-5" />
                Watch Party
              </h2>
              <button
                onClick={() => setShowPartyPanel(false)}
                className="rounded p-1 transition-colors hover:bg-white/10"
              >
                <X className="h-5 w-5 text-muted-foreground" />
              </button>
            </div>

            <p className="mb-2 text-sm text-muted-foreground">
              {memberCount} {memberCount === 1 ? "persona conectada" : "personas conectadas"}
            </p>

            {role === "host" ? (
              <>
                <p className="mb-3 text-sm text-muted-foreground">
                  Comparte este enlace para que otros se unan a tu sesión sincronizada:
                </p>
                <div className="mb-3 flex items-center gap-2">
                  <input
                    readOnly
                    value={inviteLink}
                    className="flex-1 truncate rounded-md border border-border bg-background px-3 py-2 text-xs text-foreground"
                  />
                  <Button size="sm" variant="outline" className="gap-1.5" onClick={handleCopyInvite}>
                    {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    {copied ? "Copiado" : "Copiar"}
                  </Button>
                </div>
                <p className="mb-6 text-center text-sm text-muted-foreground">
                  Código: <span className="font-mono font-bold text-foreground">{partyCode}</span>
                </p>
                <Button
                  variant="destructive"
                  className="w-full gap-2"
                  onClick={() => {
                    endParty()
                    setShowPartyPanel(false)
                  }}
                >
                  <StopCircle className="h-4 w-4" />
                  Terminar Watch Party
                </Button>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                Estás viendo en sincronía con el anfitrión. La reproducción la controla quien
                inició la sala.
              </p>
            )}

            {partyError && (
              <p className="mt-3 text-sm text-destructive">{partyError}</p>
            )}
          </div>
        </div>
      )}

      {/* ── Watch Party: reanudar tras autoplay bloqueado (solo invitado) ──── */}
      {needsResumeTap && role === "guest" && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
          <div className="mx-4 flex w-full max-w-sm flex-col items-center gap-4 rounded-xl border border-border bg-card p-6 text-center shadow-2xl">
            <Users className="h-8 w-8 text-muted-foreground" />
            <h2 className="text-lg font-bold text-foreground">Reanuda la reproducción</h2>
            <p className="text-sm text-muted-foreground">
              Tu navegador bloqueó la reproducción automática. Toca el botón para continuar
              sincronizado con el anfitrión.
            </p>
            <Button className="w-full gap-2" onClick={handleResumeTap}>
              <Play className="h-4 w-4 fill-current" />
              Reanudar reproducción
            </Button>
          </div>
        </div>
      )}

      {/* ── Watch Party: aviso de cierre ──────────────────────────────────── */}
      {partyNotice && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
          <div className="mx-4 w-full max-w-sm rounded-xl border border-border bg-card p-6 text-center shadow-2xl">
            <h2 className="mb-2 text-lg font-bold text-foreground">Watch Party finalizada</h2>
            <p className="mb-6 text-sm text-muted-foreground">{partyNotice}</p>
            <Button className="w-full" onClick={() => setPartyNotice(null)}>
              Entendido
            </Button>
          </div>
        </div>
      )}

      {/* ── Resume Modal ──────────────────────────────────────────────────── */}
      {showResumeModal && savedProgress !== null && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
          <div className="mx-4 w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-2xl">
            <h2 className="mb-2 text-xl font-bold text-foreground">
              Continuar viendo {movie.title}?
            </h2>
            <p className="mb-6 text-sm text-muted-foreground">
              Te quedaste en {formatResumeTime(savedTimeSec)} (
              {Math.round(savedProgress)}% completado)
              {movie.type === "series" ? ` · S${season}:E${episode}` : ""}
            </p>
            <div className="mb-6 h-1.5 w-full rounded-full bg-gray-700">
              <div
                className="h-full rounded-full bg-primary"
                style={{ width: `${savedProgress}%` }}
              />
            </div>
            <div className="flex gap-3">
              <Button className="flex-1 gap-2" onClick={handleResume}>
                <Play className="h-4 w-4 fill-current" />
                Continuar
              </Button>
              <Button
                variant="outline"
                className="flex-1 gap-2"
                onClick={handleStartOver}
              >
                <RotateCcw className="h-4 w-4" />
                Empezar de nuevo
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ── Episode Panel ─────────────────────────────────────────────────── */}
      <AnimatePresence>
        {showEpisodePanel && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-30 bg-black/50"
              onClick={() => setShowEpisodePanel(false)}
            />
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{
                type: "tween",
                duration: 0.22,
                ease: [0.32, 0.72, 0, 1],
              }}
              className="absolute top-0 right-0 bottom-0 z-40 flex w-80 flex-col overflow-hidden bg-zinc-900 sm:w-96"
              onClick={(e) => e.stopPropagation()}
            >
              {panelView === "episodes" ? (
                <>
                  {/* Episodes header */}
                  <div className="flex flex-shrink-0 items-center justify-between border-b border-white/10 px-4 py-4">
                    <button
                      onClick={() => setPanelView("seasons")}
                      className="flex items-center gap-1.5 text-sm font-semibold text-white transition-colors hover:text-white/70"
                    >
                      <ChevronLeft className="h-4 w-4" />
                      Temporada {season}
                    </button>
                    <button
                      onClick={() => setShowEpisodePanel(false)}
                      className="rounded p-1 transition-colors hover:bg-white/10"
                    >
                      <X className="h-5 w-5 text-white/60" />
                    </button>
                  </div>

                  {/* Episode list */}
                  <div className="overflow-y-auto">
                    {getEpisodesForSeason(season, movie).map((ep) => {
                      const isActive = episode === ep
                      const epProgress = isActive ? progress : 0
                      return (
                        <button
                          key={ep}
                          onClick={() => {
                            setEpisode(ep)
                            setShowEpisodePanel(false)
                            if (!isActive) {
                              setProgress(0)
                              progressRef.current = 0
                              if (videoRef.current)
                                videoRef.current.currentTime = 0
                            }
                          }}
                          className={cn(
                            "flex w-full items-center gap-4 px-4 py-3.5 text-left transition-colors hover:bg-white/5",
                            isActive && "bg-white/5"
                          )}
                        >
                          <span className="w-5 flex-shrink-0 text-center text-sm text-white/40">
                            {ep}
                          </span>
                          <span
                            className={cn(
                              "flex-1 text-sm font-medium",
                              isActive ? "text-white" : "text-white/80"
                            )}
                          >
                            Episodio {ep}
                          </span>
                          <div className="w-14 flex-shrink-0">
                            <div className="h-0.5 w-full rounded-full bg-white/20">
                              {epProgress > 0 && (
                                <div
                                  className="h-full rounded-full bg-primary"
                                  style={{ width: `${epProgress}%` }}
                                />
                              )}
                            </div>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                </>
              ) : (
                <>
                  {/* Seasons header */}
                  <div className="flex flex-shrink-0 items-center justify-between border-b border-white/10 px-4 py-4">
                    <h3 className="font-semibold text-white">{movie.title}</h3>
                    <button
                      onClick={() => setShowEpisodePanel(false)}
                      className="rounded p-1 transition-colors hover:bg-white/10"
                    >
                      <X className="h-5 w-5 text-white/60" />
                    </button>
                  </div>

                  {/* Season list */}
                  <div className="overflow-y-auto">
                    {Array.from(
                      { length: movie.seasons ?? 1 },
                      (_, i) => i + 1
                    ).map((s) => (
                      <button
                        key={s}
                        onClick={() => {
                          setSeason(s)
                          setEpisode(1)
                          setPanelView("episodes")
                        }}
                        className="flex w-full items-center gap-4 px-4 py-4 text-left transition-colors hover:bg-white/5"
                      >
                        <Check
                          className={cn(
                            "h-4 w-4 flex-shrink-0 text-white",
                            season === s ? "opacity-100" : "opacity-0"
                          )}
                        />
                        <span
                          className={cn(
                            "text-sm font-medium",
                            season === s ? "text-white" : "text-white/70"
                          )}
                        >
                          Temporada {s}
                        </span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* ── Video ─────────────────────────────────────────────────────────── */}
      <div className="absolute inset-0 bg-black">
        <video
          ref={videoRef}
          src={activeVideoUrl}
          className="h-full w-full object-contain"
          playsInline
          onLoadedMetadata={handleLoadedMetadata}
          onTimeUpdate={handleTimeUpdate}
          onEnded={handleEnded}
          onSeeked={handleSeeked}
        />
      </div>

      {/* ── Controls overlay ──────────────────────────────────────────────── */}
      <div
        className={cn(
          "absolute inset-0 flex flex-col justify-between transition-opacity duration-300",
          showControls ? "opacity-100" : "opacity-0"
        )}
      >
        {/* Top bar */}
        <div className="bg-gradient-to-b from-black/80 via-black/30 to-transparent p-4 md:p-6">
          <div className="flex items-center justify-between">
            <Button
              variant="ghost"
              className="gap-2 text-white hover:bg-white/20"
              asChild
            >
              <Link to={`/pelicula/${movie.id}`}>
                <ChevronLeft className="h-5 w-5" />
                <span className="hidden md:inline">Volver</span>
              </Link>
            </Button>

            <div className="text-center">
              <h1 className="text-lg font-semibold text-white md:text-xl">
                {movie.title}
              </h1>
              <p className="text-sm text-white/60">
                {movie.type === "series"
                  ? `Temporada ${season}, Episodio ${episode}`
                  : movie.year}
              </p>
            </div>

            {/* ── Watch Party control ─────────────────────────────────── */}
            <div className="flex w-20 justify-end md:w-auto">
              {role ? (
                <button
                  onClick={() => setShowPartyPanel(true)}
                  className="flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs font-medium text-white backdrop-blur-sm transition-colors hover:bg-white/20"
                  title="Watch Party"
                >
                  <Users className="h-3.5 w-3.5" />
                  <span>{memberCount}</span>
                </button>
              ) : isPremium && !isGuestMode ? (
                <button
                  onClick={handleStartParty}
                  className="flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs font-medium text-white backdrop-blur-sm transition-colors hover:bg-white/20"
                >
                  <Users className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">Watch Party</span>
                </button>
              ) : null}
            </div>
          </div>
        </div>

        {/* Center: click area + flash + play button */}
        <div
          className="relative flex flex-1 cursor-pointer items-center justify-center"
          onClick={togglePlay}
        >
          {/* Center flash animation */}
          <AnimatePresence>
            {centerFlash && (
              <motion.div
                key={flashKey}
                initial={{ opacity: 0.9, scale: 0.7 }}
                animate={{ opacity: 0, scale: 1.5 }}
                transition={{ duration: 0.45 }}
                className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center"
              >
                <div className="flex h-24 w-24 items-center justify-center rounded-full bg-white/25 backdrop-blur-sm">
                  {centerFlash === "play" ? (
                    <Play className="h-10 w-10 translate-x-0.5 fill-white text-white" />
                  ) : (
                    <Pause className="h-10 w-10 fill-white text-white" />
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Persistent center button (oculto para invitados: modo espejo) */}
          {role !== "guest" && (
            <button
              onClick={(e) => {
                e.stopPropagation()
                togglePlay()
              }}
              className="z-10 flex h-16 w-16 items-center justify-center rounded-full border-2 border-white/40 bg-white/15 backdrop-blur-sm transition-all hover:scale-105 hover:bg-white/25 active:scale-95"
            >
              {isPlaying ? (
                <Pause className="h-7 w-7 fill-white text-white" />
              ) : (
                <Play className="h-7 w-7 translate-x-0.5 fill-white text-white" />
              )}
            </button>
          )}
        </div>

        {/* Bottom bar */}
        <div className="bg-gradient-to-t from-black/90 via-black/50 to-transparent px-4 pt-8 pb-4 md:px-6 md:pb-6">
          {/* Progress bar */}
          <div className="mb-3">
            <Slider
              value={[progress]}
              max={100}
              step={0.1}
              disabled={role === "guest"}
              onValueChange={(value) => {
                if (role === "guest") return
                const pct = value[0]
                setProgress(pct)
                progressRef.current = pct
                if (videoRef.current && duration > 0) {
                  videoRef.current.currentTime = (pct / 100) * duration
                }
              }}
              className={cn(
                "cursor-pointer",
                role === "guest" && "pointer-events-none opacity-70"
              )}
            />
            <div className="mt-1.5 flex justify-between text-xs text-white/50">
              <span>{formatTime(progress)}</span>
              <span>{formatTime(100)}</span>
            </div>
          </div>

          {/* Control buttons */}
          <div className="flex items-center justify-between gap-2">
            {/* Left group */}
            <div className="flex items-center gap-1 md:gap-2">
              {/* Play/Pause + skip: ocultos para invitados (modo espejo) */}
              {role !== "guest" && (
                <>
                  <button
                    onClick={togglePlay}
                    className="flex h-9 w-9 items-center justify-center rounded-full text-white transition hover:bg-white/20"
                  >
                    {isPlaying ? (
                      <Pause className="h-5 w-5 fill-white" />
                    ) : (
                      <Play className="h-5 w-5 translate-x-0.5 fill-white" />
                    )}
                  </button>

                  {/* Skip back 10s */}
                  <button
                    onClick={skipBack}
                    className="relative flex h-9 w-9 items-center justify-center text-white opacity-80 transition hover:scale-110 hover:opacity-100"
                    title="Retroceder 10s (←)"
                  >
                    <RotateCcw className="h-6 w-6" />
                    <span className="absolute text-[8px] font-bold">10</span>
                  </button>

                  {/* Skip forward 10s */}
                  <button
                    onClick={skipFwd}
                    className="relative flex h-9 w-9 items-center justify-center text-white opacity-80 transition hover:scale-110 hover:opacity-100"
                    title="Adelantar 10s (→)"
                  >
                    <RotateCw className="h-6 w-6" />
                    <span className="absolute text-[8px] font-bold">10</span>
                  </button>
                </>
              )}

              {/* Volume */}
              <div
                className="flex items-center gap-2"
                onMouseEnter={() => setShowVolumeSlider(true)}
                onMouseLeave={() => setShowVolumeSlider(false)}
              >
                <button
                  onClick={() => setIsMuted(!isMuted)}
                  className="flex h-9 w-9 items-center justify-center rounded-full text-white transition hover:bg-white/20"
                  title="Silenciar (M)"
                >
                  {isMuted || volume === 0 ? (
                    <VolumeX className="h-5 w-5" />
                  ) : (
                    <Volume2 className="h-5 w-5" />
                  )}
                </button>

                <AnimatePresence>
                  {showVolumeSlider && (
                    <motion.div
                      initial={{ opacity: 0, scaleX: 0 }}
                      animate={{ opacity: 1, scaleX: 1 }}
                      exit={{ opacity: 0, scaleX: 0 }}
                      style={{ originX: 0 }}
                      className="w-14"
                    >
                      <Slider
                        value={[isMuted ? 0 : volume]}
                        max={100}
                        onValueChange={([v]) => {
                          setVolume(v)
                          if (v > 0) setIsMuted(false)
                        }}
                        className="w-14 [&_.relative]:h-1 [&_[role=slider]]:h-3 [&_[role=slider]]:w-3"
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* Right group */}
            <div className="flex items-center gap-1.5 md:gap-2">
              {/* Episode selector (series only) */}
              {movie.type === "series" && (
                <button
                  onClick={() => {
                    setPanelView("episodes")
                    setShowEpisodePanel(true)
                  }}
                  className="flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs text-white backdrop-blur-sm transition-colors hover:bg-white/20"
                >
                  <ListVideo className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">
                    S{season}:E{episode}
                  </span>
                  <span className="sm:hidden">E{episode}</span>
                </button>
              )}

              {/* Download button (Premium only) */}
              {isPremium && role !== "guest" && (
                <button
                  onClick={handleDownload}
                  disabled={downloadingEp || isDownloaded}
                  className="flex items-center gap-1 rounded-lg border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs text-white backdrop-blur-sm transition-colors hover:bg-white/20 disabled:opacity-50"
                  title={isDownloaded ? "Descargado" : "Descargar"}
                >
                  {isDownloaded ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Download className="h-3.5 w-3.5" />
                  )}
                  <span className="hidden sm:inline">
                    {downloadingEp ? "..." : isDownloaded ? "Descargado" : "Descargar"}
                  </span>
                </button>
              )}

              {/* Quality selector */}
              <div className="relative">
                <button
                  onClick={() => setShowQualityMenu((q) => !q)}
                  className="flex items-center gap-1 rounded-lg border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs font-bold text-white backdrop-blur-sm transition-colors hover:bg-white/20"
                >
                  {quality}
                  <ChevronUp
                    className={cn(
                      "h-3 w-3 transition-transform duration-150",
                      showQualityMenu && "rotate-180"
                    )}
                  />
                </button>

                <AnimatePresence>
                  {showQualityMenu && (
                    <>
                      <div
                        className="fixed inset-0 z-10"
                        onClick={() => setShowQualityMenu(false)}
                      />
                      <motion.div
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 6 }}
                        transition={{ duration: 0.15 }}
                        className="absolute right-0 bottom-full z-20 mb-2 min-w-[110px] overflow-hidden rounded-xl border border-white/10 bg-black/90 shadow-xl backdrop-blur-md"
                      >
                        {(["1080p", "720p", "480p"] as const).map((q) => (
                          <button
                            key={q}
                            onClick={() => handleQualityChange(q)}
                            className="flex w-full items-center gap-2 px-4 py-2.5 text-sm text-white transition-colors hover:bg-white/10"
                          >
                            <Check
                              className={cn(
                                "h-3.5 w-3.5 flex-shrink-0",
                                quality === q ? "opacity-100" : "opacity-0"
                              )}
                            />
                            {q}
                          </button>
                        ))}
                      </motion.div>
                    </>
                  )}
                </AnimatePresence>
              </div>

              {/* Fullscreen */}
              <button
                onClick={() => document.documentElement.requestFullscreen?.()}
                className="flex h-9 w-9 items-center justify-center rounded-full text-white transition hover:bg-white/20"
                title="Pantalla completa (F)"
              >
                <Maximize className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
