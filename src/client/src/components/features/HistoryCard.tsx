import { Link, useNavigate } from "react-router-dom"
import { Play, Info } from "lucide-react"
import { motion } from "framer-motion"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import type { Movie } from "@/types/movie"
import type { WatchProgress } from "@/types/history"

function formatWatchTime(secs: number): string {
  if (!secs) return "0s"
  const m = Math.floor(secs / 60)
  const s = secs % 60
  if (m > 0 && s > 0) return `${m}min ${s}s`
  if (m > 0) return `${m}min`
  return `${s}s`
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const days = Math.floor(diff / 86_400_000)
  if (days === 0) return "Hoy"
  if (days === 1) return "Ayer"
  if (days < 7) return `Hace ${days} dias`
  return new Date(iso).toLocaleDateString("es-GT", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })
}

const overlayVariants = {
  rest: { opacity: 0 },
  hover: { opacity: 1, transition: { delay: 0.15, duration: 0.18 } },
}

interface HistoryCardProps {
  wp: WatchProgress
  movie: Movie
}

export default function HistoryCard({ wp, movie }: HistoryCardProps) {
  const navigate = useNavigate()
  const progressColor = wp.completed ? "bg-green-500" : "bg-primary"

  return (
    <motion.div
      className="group relative cursor-pointer overflow-hidden rounded-xl border border-border bg-card shadow-sm transition-shadow hover:shadow-lg"
      initial="rest"
      whileHover="hover"
      onClick={() => navigate(`/pelicula/${movie.id}`)}
    >
      <div className="relative aspect-video overflow-hidden">
        <Link to={`/pelicula/${movie.id}`}>
          <img
            src={movie.backdrop}
            alt={movie.title}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            loading="lazy"
          />
        </Link>

        <Badge className="absolute top-2 left-2 bg-black/70 text-[10px] text-white">
          {movie.type === "series" ? "Serie" : "Pelicula"}
        </Badge>

        {wp.completed && (
          <Badge className="absolute top-2 right-2 bg-green-600 text-[10px] text-white">
            Completado
          </Badge>
        )}

        <motion.div
          className="absolute inset-0 flex items-center justify-center gap-3 bg-black/50"
          variants={overlayVariants}
        >
          <Link to={`/ver/${movie.id}`} onClick={(e) => e.stopPropagation()}>
            <button className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-black transition-transform hover:scale-110">
              <Play className="h-5 w-5 fill-current" />
            </button>
          </Link>
          <Link to={`/pelicula/${movie.id}`}>
            <button className="flex h-11 w-11 items-center justify-center rounded-full border border-white/60 bg-black/50 text-white transition-transform hover:scale-110">
              <Info className="h-5 w-5" />
            </button>
          </Link>
        </motion.div>

        <div className="absolute right-0 bottom-0 left-0 h-1 bg-gray-700/80">
          <div
            className={cn("h-full transition-all", progressColor)}
            style={{ width: `${wp.progress}%` }}
          />
        </div>
      </div>

      <div className="px-3 py-2.5">
        <h3 className="line-clamp-1 text-sm font-semibold text-foreground">
          {movie.title}
        </h3>
        <div className="mt-1 flex items-center justify-between text-xs text-muted-foreground">
          <span>
            {wp.season
              ? `S${wp.season}:E${wp.episode} · ${formatWatchTime(wp.currentTimeSec)}`
              : wp.completed
                ? "Completado"
                : formatWatchTime(wp.currentTimeSec)}
          </span>
          <span>{timeAgo(wp.lastWatched)}</span>
        </div>
        {!wp.completed && (
          <p className="mt-0.5 text-xs text-primary">
            {Math.round(wp.progress)}% completado
          </p>
        )}
      </div>
    </motion.div>
  )
}
