import { useState } from "react"
import { Link } from "react-router-dom"
import { Play } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { getEpisodesForSeason } from "@/lib/utils"
import type { Movie } from "@/types/movie"

interface EpisodesSectionProps {
  movie: Movie
}

export default function EpisodesSection({ movie }: EpisodesSectionProps) {
  const [selectedSeason, setSelectedSeason] = useState(1)
  const seasonEpisodes = getEpisodesForSeason(selectedSeason, movie)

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
        {seasonEpisodes.map((epNum) => (
          <Link
            key={epNum}
            to={`/ver/${movie.id}`}
            className="group overflow-hidden rounded-xl border border-border bg-card transition-all hover:border-primary/50 hover:shadow-lg"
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
            <div className="p-3">
              <p className="text-sm font-medium text-foreground">
                Episodio {epNum}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {movie.duration}
              </p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  )
}
