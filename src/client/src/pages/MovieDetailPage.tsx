import { useEffect, useState } from "react"
import { useParams, useNavigate, Link } from "react-router-dom"
import {
  Play,
  Download,
  Star,
  Clock,
  Calendar,
  Users,
  Film,
  ChevronLeft,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import StarRating from "@/components/features/StarRating"
import { getContentDetail } from "@/api/catalog.api"
import { useRating } from "@/contexts/RatingContext"
import { GENRE_LABELS, type Genre } from "@/types/movie"
import { usePremiumStatus } from "@/hooks/usePremiumStatus"
import { useAuth } from "@/contexts/AuthContext"
import { downloadVideo, buildDownloadId, getDownloadsByContent } from "@/lib/downloads"
import EpisodesSection from "./movie-detail/EpisodesSection"
import type { Movie } from "@/types/movie"

export default function MovieDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { activeProfile } = useAuth()
  const { isPremium } = usePremiumStatus()
  const [movie, setMovie] = useState<Movie | null>(null)
  const [loading, setLoading] = useState(true)
  const [downloading, setDownloading] = useState(false)
  const [isDownloaded, setIsDownloaded] = useState(false)
  const {
    rateMovie,
    getUserRating,
    getCommunityAverage,
    getCommunityCount,
    ensureMovieRatingData,
  } = useRating()
  const [ratingError, setRatingError] = useState("")

  useEffect(() => {
    if (!id) return
    const fetchContent = async () => {
      setLoading(true)
      const detail = await getContentDetail(id)
      if (detail) {
        setMovie(detail.movie)
      }
      setLoading(false)
    }
    void fetchContent()
  }, [id])

  useEffect(() => {
    if (!id || !activeProfile || !isPremium) return
    getDownloadsByContent(id, activeProfile.id).then((entries) => {
      setIsDownloaded(entries.length > 0)
    })
  }, [id, activeProfile, isPremium])

  const handleDownload = async () => {
    if (!movie || !activeProfile || !id) return
    setDownloading(true)
    try {
      const videoUrl = movie.videoUrl ?? movie.videoUrls?.["1080p"] ?? movie.videoUrls?.["720p"]
      if (!videoUrl) throw new Error("No hay URL de video disponible")
      const downloadId = buildDownloadId(activeProfile.id, id)
      await downloadVideo(
        videoUrl,
        {
          id: downloadId,
          profileId: activeProfile.id,
          contentId: id,
          title: movie.title,
          posterUrl: movie.poster,
          type: movie.type,
          downloadedAt: Date.now(),
          size: 0,
        },
        activeProfile.id
      )
      setIsDownloaded(true)
    } catch (err) {
      console.error("Error al descargar:", err)
    } finally {
      setDownloading(false)
    }
  }

  useEffect(() => {
    if (!movie) return
    void ensureMovieRatingData(movie.id)
  }, [ensureMovieRatingData, movie])

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center pt-16">
        <p className="text-muted-foreground">Cargando contenido...</p>
      </div>
    )
  }

  if (!movie) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center pt-16">
        <h1 className="text-2xl font-bold text-foreground">
          Contenido no encontrado
        </h1>
        <p className="mt-2 text-muted-foreground">
          El contenido que buscas no existe o fue removido.
        </p>
        <Button asChild className="mt-4">
          <Link to="/catalogo">Volver al inicio</Link>
        </Button>
      </div>
    )
  }

  const userRating = getUserRating(movie.id)
  const communityAvg = getCommunityAverage(movie.id)
  const communityCount = getCommunityCount(movie.id)

  const handleRateMovie = async (value: number) => {
    try {
      setRatingError("")
      await rateMovie(movie.id, value)
    } catch (error) {
      setRatingError(
        error instanceof Error ? error.message : "No se pudo guardar la calificación"
      )
    }
  }

  return (
    <div className="min-h-screen">
      <div className="relative h-[60vh] min-h-[400px] w-full">
        <img
          src={movie.backdrop}
          alt={movie.title}
          className="h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/70 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-r from-background via-background/50 to-transparent" />

        <div className="absolute top-20 left-4 z-10 md:left-6">
          <Button
            variant="ghost"
            size="sm"
            className="gap-2"
            onClick={() => navigate("/catalogo")}
          >
            <ChevronLeft className="h-4 w-4" />
            Volver
          </Button>
        </div>
      </div>

      <div className="relative z-10 mx-auto -mt-48 max-w-7xl px-4 pb-16 md:px-6">
        <div className="flex flex-col gap-8 md:flex-row">
          <div className="flex-shrink-0">
            <div className="w-48 overflow-hidden rounded-xl border border-border shadow-2xl md:w-64">
              <img
                src={movie.poster}
                alt={movie.title}
                className="h-full w-full object-cover"
              />
            </div>
          </div>

          <div className="flex-1 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {movie.badge && (
                <Badge className="bg-primary text-primary-foreground">
                  {movie.badge}
                </Badge>
              )}
              <Badge variant="outline">{movie.maturityRating}</Badge>
              <Badge variant="outline">
                {movie.type === "series" ? "Serie" : "Pelicula"}
              </Badge>
            </div>

            <h1 className="text-3xl font-bold text-foreground md:text-4xl lg:text-5xl">
              {movie.title}
            </h1>

            <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
              <div className="flex items-center gap-1">
                <Star className="h-4 w-4 fill-chart-4 text-chart-4" />
                <span className="font-semibold text-foreground">
                  {communityCount > 0 ? communityAvg.toFixed(1) : "Sin calificar"}
                </span>
                {communityCount > 0 && (
                  <span>({communityCount.toLocaleString()} votos)</span>
                )}
              </div>
              <div className="flex items-center gap-1">
                <Calendar className="h-4 w-4" />
                <span>{movie.year}</span>
              </div>
              <div className="flex items-center gap-1">
                <Clock className="h-4 w-4" />
                <span>{movie.duration}</span>
              </div>
              {movie.type === "series" && movie.seasons && (
                <div className="flex items-center gap-1">
                  <Film className="h-4 w-4" />
                  <span>
                    {movie.seasons} temporadas, {movie.episodes} episodios
                  </span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {movie.genre.map((g) => (
                <Link
                  key={g}
                  to={`/peliculas?genre=${g}`}
                  className="rounded-full border border-border px-3 py-1 text-sm text-muted-foreground transition-colors hover:border-primary hover:text-primary"
                >
                  {GENRE_LABELS[g as Genre] || g}
                </Link>
              ))}
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <Button size="lg" className="gap-2" asChild>
                <Link to={`/ver/${movie.id}`}>
                  <Play className="h-5 w-5 fill-current" />
                  Reproducir
                </Link>
              </Button>
              {isPremium && movie.type === "movie" && (
                <Button
                  size="lg"
                  variant="outline"
                  className="gap-2"
                  onClick={handleDownload}
                  disabled={downloading || isDownloaded}
                >
                  <Download className="h-5 w-5" />
                  {downloading ? "Descargando..." : isDownloaded ? "Descargado" : "Descargar"}
                </Button>
              )}
            </div>

            <div className="rounded-xl border border-border bg-card p-4">
              <h3 className="mb-3 font-semibold text-foreground">
                Califica este contenido
              </h3>
              <div className="flex items-center gap-4">
                <StarRating
                  value={userRating?.value ?? 0}
                  onChange={handleRateMovie}
                  size="lg"
                />
                <div className="text-sm text-muted-foreground">
                  {userRating ? "Tu calificacion" : "Sin calificar"}
                </div>
              </div>
              {ratingError && (
                <p className="mt-3 text-sm text-red-500">{ratingError}</p>
              )}
              {communityCount > 0 && (
                <div className="mt-3 flex items-center gap-2 border-t border-border pt-3">
                  <Star className="h-4 w-4 fill-chart-4 text-chart-4" />
                  <span className="text-sm font-medium text-foreground">
                    {communityAvg.toFixed(1)}/5
                  </span>
                  <span className="text-sm text-muted-foreground">
                    ({communityCount} calificaciones de la comunidad)
                  </span>
                </div>
              )}
            </div>

            <div className="pt-4">
              <h3 className="mb-2 font-semibold text-foreground">Sinopsis</h3>
              <p className="leading-relaxed text-muted-foreground">
                {movie.description}
              </p>
            </div>

            <Separator />
            <div className="grid gap-4 md:grid-cols-2">
              {movie.director && (
                <div>
                  <h4 className="text-sm font-semibold text-foreground">
                    Director
                  </h4>
                  <p className="text-sm text-muted-foreground">
                    {movie.director}
                  </p>
                </div>
              )}
              {movie.cast && movie.cast.length > 0 && (
                <div>
                  <h4 className="text-sm font-semibold text-foreground">
                    Reparto
                  </h4>
                  <div className="flex items-center gap-1 text-sm text-muted-foreground">
                    <Users className="h-4 w-4" />
                    <span>{movie.cast.join(", ")}</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {movie.type === "series" && <EpisodesSection movie={movie} />}
      </div>
    </div>
  )
}
