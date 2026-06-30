import { useState, useEffect, useCallback } from "react"
import { Link } from "react-router-dom"
import { Play, Download, Check } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { getEpisodesForSeason } from "@/lib/utils"
import { useAuth } from "@/contexts/AuthContext"
import { usePremiumStatus } from "@/hooks/usePremiumStatus"
import {
  downloadVideo,
  buildDownloadId,
  getDownloadsByContent,
} from "@/lib/downloads"
import type { Movie, EpisodeEntry } from "@/types/movie"

interface EpisodesSectionProps {
  movie: Movie
}

export default function EpisodesSection({ movie }: EpisodesSectionProps) {
  const { activeProfile } = useAuth()
  const { isPremium } = usePremiumStatus()
  const [selectedSeason, setSelectedSeason] = useState(1)
  const [downloading, setDownloading] = useState<string | null>(null)
  const [downloadedIds, setDownloadedIds] = useState<Set<string>>(new Set())
  const seasonEpisodes = getEpisodesForSeason(selectedSeason, movie)

  const episodeDataMap = new Map<number, EpisodeEntry>()
  movie.episodeList?.forEach((ep) => {
    if (ep.season === selectedSeason) {
      episodeDataMap.set(ep.episode, ep)
    }
  })

  const loadDownloaded = useCallback(async () => {
    if (!activeProfile || !isPremium) return
    const entries = await getDownloadsByContent(movie.id, activeProfile.id)
    setDownloadedIds(new Set(entries.map((e) => e.episode?.toString() ?? "").filter(Boolean)))
  }, [movie.id, activeProfile, isPremium])

  useEffect(() => {
    loadDownloaded()
  }, [loadDownloaded])

  const handleDownload = async (epNum: number) => {
    if (!activeProfile) return
    const epData = episodeDataMap.get(epNum)
    const videoUrl = epData?.videoUrl ?? movie.videoUrls?.["1080p"] ?? movie.videoUrls?.["720p"] ?? movie.videoUrl
    if (!videoUrl) return
    const key = `${epNum}`
    setDownloading(key)
    try {
      const downloadId = buildDownloadId(activeProfile.id, movie.id, selectedSeason, epNum)
      await downloadVideo(
        videoUrl,
        {
          id: downloadId,
          profileId: activeProfile.id,
          contentId: movie.id,
          title: movie.title,
          posterUrl: movie.poster,
          type: "series",
          season: selectedSeason,
          episode: epNum,
          episodeTitle: epData?.title ?? `Episodio ${epNum}`,
          downloadedAt: Date.now(),
          size: 0,
        },
        activeProfile.id
      )
      setDownloadedIds((prev) => new Set(prev).add(key))
    } catch (err) {
      console.error("Error al descargar episodio:", err)
    } finally {
      setDownloading(null)
    }
  }

  if (!movie.seasons || !movie.episodes) return null

  return (
    <section className="mt-12">
      <h2 className="mb-4 text-2xl font-bold text-foreground">Episodios</h2>

      <div className="mb-6 flex flex-wrap gap-2">
        {Array.from({ length: movie.seasons }, (_, i) => i + 1).map((s) => (
          <button
            key={s}
            onClick={() => setSelectedSeason(s)}
            className={`rounded-lg border px-4 py-1.5 text-sm font-medium transition-all ${
              selectedSeason === s
                ? "border-primary bg-primary/10 text-primary"
                : "border-border text-muted-foreground hover:border-primary/50 hover:text-foreground"
            }`}
          >
            Temporada {s}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {seasonEpisodes.map((epNum) => {
          const isEpDownloaded = downloadedIds.has(`${epNum}`)
          const isEpDownloading = downloading === `${epNum}`
          return (
            <div
              key={epNum}
              className="group overflow-hidden rounded-xl border border-border bg-card transition-all hover:border-primary/50 hover:shadow-lg"
            >
              <Link
                to={`/ver/${movie.id}`}
                className="block"
              >
                <div className="relative aspect-video overflow-hidden">
                  <img
                    src={movie.backdrop}
                    alt={`Episodio ${epNum}`}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 flex items-center justify-center bg-black/0 transition-colors group-hover:bg-black/50">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-white bg-black/50 opacity-0 transition-opacity group-hover:opacity-100">
                      <Play className="h-5 w-5 fill-white text-white" />
                    </div>
                  </div>
                  <Badge className="absolute top-2 left-2 bg-black/70 text-[10px] text-white">
                    E{epNum}
                  </Badge>
                </div>
              </Link>
              <div className="p-3">
                <Link to={`/ver/${movie.id}`}>
                  <p className="text-sm font-medium text-foreground">
                    Episodio {epNum}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {movie.duration}
                  </p>
                </Link>
                {isPremium && (
                  <Button
                    size="sm"
                    variant={isEpDownloaded ? "secondary" : "outline"}
                    className="mt-2 w-full gap-1.5"
                    onClick={() => handleDownload(epNum)}
                    disabled={isEpDownloading}
                  >
                    {isEpDownloaded ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Download className="h-3.5 w-3.5" />
                    )}
                    {isEpDownloading
                      ? "Descargando..."
                      : isEpDownloaded
                        ? "Descargado"
                        : "Descargar"}
                  </Button>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
