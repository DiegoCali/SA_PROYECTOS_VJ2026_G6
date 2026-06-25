import { useEffect, useState, useCallback } from "react"
import { Link } from "react-router-dom"
import { Download, Play, Trash2, Film, Tv } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/contexts/AuthContext"
import { usePremiumStatus } from "@/hooks/usePremiumStatus"
import {
  getDownloadMetaList,
  removeDownload,
  decryptDownload,
} from "@/lib/downloads"
import type { DownloadMeta } from "@/types/downloads"

export default function DownloadsPage() {
  const { activeProfile } = useAuth()
  const { isPremium, loading: premiumLoading } = usePremiumStatus()
  const [downloads, setDownloads] = useState<DownloadMeta[]>([])
  const [loading, setLoading] = useState(true)
  const [playingId, setPlayingId] = useState<string | null>(null)
  const [videoUrl, setVideoUrl] = useState<string | null>(null)

  const loadDownloads = useCallback(async () => {
    if (!activeProfile) return
    setLoading(true)
    const list = await getDownloadMetaList(activeProfile.id)
    setDownloads(list)
    setLoading(false)
  }, [activeProfile])

  useEffect(() => {
    loadDownloads()
  }, [loadDownloads])

  const handleDelete = async (id: string) => {
    await removeDownload(id)
    setDownloads((prev) => prev.filter((d) => d.id !== id))
    if (playingId === id) {
      setPlayingId(null)
      setVideoUrl(null)
    }
  }

  const handlePlay = async (entry: DownloadMeta) => {
    const full = await import("@/lib/downloads").then((m) => m.getDownload(entry.id))
    if (!full) return
    const blob = await decryptDownload(full, activeProfile!.id)
    const url = URL.createObjectURL(blob)
    if (videoUrl) URL.revokeObjectURL(videoUrl)
    setVideoUrl(url)
    setPlayingId(entry.id)
  }

  const handleClosePlayer = () => {
    if (videoUrl) URL.revokeObjectURL(videoUrl)
    setVideoUrl(null)
    setPlayingId(null)
  }

  if (premiumLoading || loading) {
    return (
      <div className="flex min-h-screen items-center justify-center pt-20">
        <p className="text-muted-foreground">Cargando...</p>
      </div>
    )
  }

  if (!isPremium) {
    return (
      <div className="min-h-screen pt-20 pb-16">
        <div className="mx-auto max-w-7xl px-4 md:px-6">
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-muted">
              <Download className="h-10 w-10 text-muted-foreground" />
            </div>
            <h2 className="text-xl font-semibold text-foreground">
              Funcion exclusiva para Premium
            </h2>
            <p className="mt-2 max-w-md text-sm text-muted-foreground">
              Descarga tus peliculas y episodios favoritos para verlos sin
              conexion. Actualiza tu plan para disfrutar de esta caracteristica.
            </p>
            <Button asChild className="mt-6">
              <Link to="/cuenta">Mejorar plan</Link>
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen pt-20 pb-16">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground md:text-4xl">
            Mis Descargas
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {downloads.length} {downloads.length === 1 ? "titulo descargado" : "titulos descargados"}
          </p>
        </div>

        {videoUrl && (
          <div className="mb-8 overflow-hidden rounded-xl border border-border bg-black">
            <div className="flex items-center justify-between px-4 py-2">
              <span className="text-sm font-medium text-white">
                Reproduciendo
              </span>
              <button
                onClick={handleClosePlayer}
                className="rounded p-1 text-white/60 transition-colors hover:bg-white/10 hover:text-white"
              >
                Cerrar
              </button>
            </div>
            <video
              src={videoUrl}
              controls
              autoPlay
              className="w-full max-h-[70vh]"
            />
          </div>
        )}

        {downloads.length > 0 ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {downloads.map((entry) => (
              <div
                key={entry.id}
                className="group overflow-hidden rounded-xl border border-border bg-card transition-all hover:border-primary/50 hover:shadow-lg"
              >
                <div className="relative aspect-video overflow-hidden">
                  <img
                    src={entry.posterUrl}
                    alt={entry.title}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute top-2 left-2 flex gap-1">
                    <span className="rounded-md bg-black/70 px-2 py-0.5 text-[10px] font-medium text-white">
                      {entry.type === "series" ? "Serie" : "Pelicula"}
                    </span>
                    {entry.episode !== undefined && (
                      <span className="rounded-md bg-black/70 px-2 py-0.5 text-[10px] font-medium text-white">
                        S{entry.season}:E{entry.episode}
                      </span>
                    )}
                  </div>
                </div>
                <div className="p-3">
                  <div className="flex items-start gap-1">
                    {entry.type === "series" ? (
                      <Tv className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-muted-foreground" />
                    ) : (
                      <Film className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-muted-foreground" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">
                        {entry.title}
                      </p>
                      {entry.episodeTitle && (
                        <p className="truncate text-xs text-muted-foreground">
                          {entry.episodeTitle}
                        </p>
                      )}
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {(entry.size / (1024 * 1024)).toFixed(1)} MB &middot;{" "}
                    {new Date(entry.downloadedAt).toLocaleDateString()}
                  </p>
                  <div className="mt-3 flex gap-2">
                    <Button
                      size="sm"
                      className="flex-1 gap-1.5"
                      onClick={() => handlePlay(entry)}
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      Reproducir
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="gap-1.5 text-muted-foreground hover:text-red-500"
                      onClick={() => handleDelete(entry.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-muted">
              <Download className="h-10 w-10 text-muted-foreground" />
            </div>
            <h2 className="text-xl font-semibold text-foreground">
              No tienes descargas
            </h2>
            <p className="mt-2 max-w-md text-sm text-muted-foreground">
              Descarga peliculas y episodios para verlos sin conexion en
              cualquier momento
            </p>
            <Button asChild className="mt-6">
              <Link to="/catalogo">Explorar catalogo</Link>
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
