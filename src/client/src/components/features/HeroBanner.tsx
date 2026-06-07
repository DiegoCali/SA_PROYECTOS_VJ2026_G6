import { Play, Info, Star } from "lucide-react"
import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Link } from "react-router-dom"
import { motion } from "framer-motion"
import { useRating } from "@/contexts/RatingContext"
import { getFeaturedMovies } from "@/api/movies.api"
import type { Movie } from "@/types/movie"

const BACKDROP_PLACEHOLDER =
  "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=1920&h=1080&fit=crop"

export default function HeroBanner() {
  const [featuredMovie, setFeaturedMovie] = useState<Movie | null>(null)
  const { getCommunityAverage, getCommunityCount, ensureMovieRatingData } = useRating()

  useEffect(() => {
    const fetchFeatured = async () => {
      const movies = await getFeaturedMovies()
      if (movies.length > 0) {
        setFeaturedMovie(movies[0])
      }
    }
    void fetchFeatured()
  }, [])

  useEffect(() => {
    if (featuredMovie) {
      void ensureMovieRatingData(featuredMovie.id)
    }
  }, [ensureMovieRatingData, featuredMovie])

  if (!featuredMovie) return null

  const communityAvg = getCommunityAverage(featuredMovie.id)
  const communityCount = getCommunityCount(featuredMovie.id)

  return (
    <div className="relative mt-16 h-[70vh] min-h-[500px] w-full overflow-hidden">
      <div className="absolute inset-0">
        <img
          src={featuredMovie.backdrop || BACKDROP_PLACEHOLDER}
          alt={featuredMovie.title}
          className="h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/50 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/30 to-transparent" />
      </div>

      <div className="relative z-10 flex h-full items-end pb-16 md:pb-24">
        <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="max-w-2xl space-y-4"
          >
            <div className="flex flex-wrap items-center gap-2">
              {featuredMovie.badge && (
                <Badge className="bg-primary text-primary-foreground">
                  {featuredMovie.badge}
                </Badge>
              )}
              <Badge variant="outline" className="border-foreground/30">
                {featuredMovie.maturityRating}
              </Badge>
              <Badge variant="outline" className="border-foreground/30">
                {featuredMovie.year}
              </Badge>
              <div className="flex items-center gap-1">
                <Star className="h-4 w-4 fill-chart-4 text-chart-4" />
                <span className="text-sm font-medium text-foreground">
                  {communityCount > 0 ? communityAvg.toFixed(1) : "Sin calificar"}
                </span>
              </div>
              {communityCount > 0 && (
                <Badge variant="secondary" className="gap-1">
                  <Star className="h-3 w-3 fill-chart-4 text-chart-4" />
                  {communityAvg.toFixed(1)} comunidad
                </Badge>
              )}
            </div>

            <h1 className="text-4xl font-bold tracking-tight text-white md:text-5xl lg:text-6xl">
              {featuredMovie.title}
            </h1>

            <div className="flex flex-wrap items-center gap-3 text-sm text-gray-300">
              <span>{featuredMovie.duration}</span>
              <span className="h-1 w-1 rounded-full bg-muted-foreground" />
              <span>{featuredMovie.genre.join(", ")}</span>
            </div>

            <p className="line-clamp-3 text-base leading-relaxed text-gray-200 md:text-lg">
              {featuredMovie.description}
            </p>

            <div className="flex flex-wrap gap-3 pt-2">
              <Button size="lg" className="gap-2" asChild>
                <Link to={`/ver/${featuredMovie.id}`}>
                  <Play className="h-5 w-5 fill-current" />
                  Reproducir
                </Link>
              </Button>
              <Button size="lg" variant="ghost" className="gap-2" asChild>
                <Link to={`/pelicula/${featuredMovie.id}`}>
                  <Info className="h-5 w-5" />
                  Mas Info
                </Link>
              </Button>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  )
}
