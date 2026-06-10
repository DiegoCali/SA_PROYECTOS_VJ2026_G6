import { Play, Star, Info } from "lucide-react"
import { useEffect } from "react"
import { Link, useNavigate } from "react-router-dom"
import { Badge } from "@/components/ui/badge"
import { motion, type Variants } from "framer-motion"
import { useRating } from "@/contexts/RatingContext"
import { useHistory } from "@/contexts/HistoryContext"
import type { Movie } from "@/types/movie"

interface MovieCardProps {
  movie: Movie
  size?: "default" | "large"
  mode?: "row" | "grid"
  index?: number
  isRightmostVisible?: boolean
}

const overlayVariants: Variants = {
  rest: { opacity: 0, transition: { duration: 0.1 } },
  hover: { opacity: 1, transition: { delay: 0.72, duration: 0.18 } },
}

export default function MovieCard({
  movie,
  size = "default",
  mode = "row",
  index = 0,
  isRightmostVisible = false,
}: MovieCardProps) {
  const navigate = useNavigate()
  const {
    getCommunityAverage,
    getCommunityCount,
    ensureMovieRatingData,
  } = useRating()
  const { getProgress } = useHistory()

  const isLarge = size === "large"
  const communityAvg = getCommunityAverage(movie.id)
  const communityCount = getCommunityCount(movie.id)
  const watchProgress = getProgress(movie.id)
  const isGridMode = mode === "grid"

  useEffect(() => {
    void ensureMovieRatingData(movie.id)
  }, [ensureMovieRatingData, movie.id])

  let transformOrigin = "center center"
  if (!isGridMode) {
    if (index === 0) transformOrigin = "left center"
    else if (isRightmostVisible) transformOrigin = "right center"
  }

  const cardVariants: Variants = {
    rest: { scale: 1, zIndex: 1, transformOrigin },
    hover: {
      scale: isGridMode ? 1.05 : 1.15,
      zIndex: 50,
      transformOrigin,
      transition: { delay: 0.5, duration: 0.2, ease: "easeOut" as const },
    },
  }

  return (
    <motion.div
      className={
        isGridMode
          ? "relative w-full cursor-pointer"
          : `relative cursor-pointer ${isLarge ? "w-[320px]" : "w-[260px]"} flex-shrink-0 md:w-[280px] lg:w-[300px]`
      }
      variants={cardVariants}
      initial="rest"
      whileHover="hover"
      onClick={() => navigate(`/pelicula/${movie.id}`)}
    >
      <div className="relative aspect-video overflow-hidden rounded-lg bg-card shadow-lg">
        {/* Backdrop Image */}
        <img
          src={movie.backdrop}
          alt={movie.title}
          className="h-full w-full object-cover"
          loading="lazy"
        />

        {/* Badge */}
        {movie.badge && (
          <Badge className="absolute top-2 left-2 bg-primary text-[10px] text-primary-foreground">
            {movie.badge}
          </Badge>
        )}

        {/* Series Badge */}
        {movie.type === "series" && (
          <Badge
            variant="secondary"
            className="absolute top-2 right-2 bg-black/70 text-[10px] text-white"
          >
            Serie
          </Badge>
        )}

        {/* Progress Bar — always visible when in progress */}
        {watchProgress &&
          watchProgress.progress > 0 &&
          watchProgress.progress < 100 && (
            <div className="absolute right-0 bottom-0 left-0 h-1 bg-gray-700">
              <div
                className="h-full bg-primary transition-all"
                style={{ width: `${watchProgress.progress}%` }}
              />
            </div>
          )}

        {/* Hover overlay — appears after scale animation finishes */}
        <motion.div
          className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black via-black/70 to-transparent"
          variants={overlayVariants}
        >
          <div className="flex flex-col gap-1.5 p-2.5">
            {/* Title */}
            <h3 className="line-clamp-1 text-sm font-bold text-white">
              {movie.title}
            </h3>

            {/* Meta: match%, maturity, duration */}
            <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-gray-300">
              <span className="font-semibold text-green-400">
                {communityCount > 0
                  ? `${communityAvg.toFixed(1)} (${communityCount} ${communityCount === 1 ? "calificacion" : "calificaciones"})`
                  : "Sin calificaciones"}
              </span>
              <span className="rounded border border-gray-500 px-1 text-[9px]">
                {movie.maturityRating}
              </span>
              <span>{movie.duration}</span>
            </div>

            {/* Genres */}
            <div className="flex flex-wrap gap-1 text-[10px] text-gray-300">
              {movie.genre.slice(0, 2).map((g, i) => (
                <span key={g}>
                  {g}
                  {i < Math.min(movie.genre.length, 2) - 1 && (
                    <span className="ml-1">•</span>
                  )}
                </span>
              ))}
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-1.5">
              <Link
                to={`/ver/${movie.id}`}
                onClick={(e) => e.stopPropagation()}
              >
                <button className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-black transition-transform hover:scale-110">
                  <Play className="h-4 w-4 fill-current" />
                </button>
              </Link>
              <Link to={`/pelicula/${movie.id}`}>
                <button className="flex h-8 w-8 items-center justify-center rounded-full border border-gray-400 bg-black/50 text-white transition-transform hover:scale-110">
                  <Info className="h-4 w-4" />
                </button>
              </Link>
              <Link to={`/pelicula/${movie.id}`} className="ml-auto">
                <button className="flex h-8 w-8 items-center justify-center rounded-full border border-gray-400 bg-black/50 text-white transition-transform hover:scale-110">
                  <Star
                    className={`h-4 w-4 ${communityAvg > 0 ? "fill-chart-4 text-chart-4" : ""}`}
                  />
                </button>
              </Link>
            </div>

            {/* Progress text */}
            {watchProgress &&
              watchProgress.progress > 0 &&
              watchProgress.progress < 100 && (
                <p className="text-[10px] text-primary">
                  {watchProgress.season
                    ? `S${watchProgress.season}:E${watchProgress.episode} · ${watchProgress.currentTimeMin}min`
                    : `${watchProgress.currentTimeMin}min visto`}
                </p>
              )}
          </div>
        </motion.div>
      </div>
    </motion.div>
  )
}
