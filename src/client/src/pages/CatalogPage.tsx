import { useEffect, useState } from "react"
import HeroBanner from "@/components/features/HeroBanner"
import ContinueWatchingRow from "@/components/features/ContinueWatchingRow"
import MovieRow from "@/components/features/MovieRow"
import RecommendedMovieRow from "@/components/features/RecommendedMovieRow"
import {
  getTrendingMovies,
  getNewReleases,
  getMoviesByType,
  getMoviesByGenre,
} from "@/api/movies.api"
import { getRecommendations } from "@/api/recommendations.api"
import { getContentById } from "@/api/catalog.api"
import type { Movie } from "@/types/movie"
import type { RecommendationItem } from "@/api/recommendations.api"

interface RecommendedMovie {
  movie: Movie
  score: number
  reason: string
  matchingGenres: string[]
}

export default function CatalogPage() {
  const [trendingMovies, setTrendingMovies] = useState<Movie[]>([])
  const [newReleases, setNewReleases] = useState<Movie[]>([])
  const [topSeries, setTopSeries] = useState<Movie[]>([])
  const [actionMovies, setActionMovies] = useState<Movie[]>([])
  const [comedyMovies, setComedyMovies] = useState<Movie[]>([])
  const [recommendedMovies, setRecommendedMovies] = useState<RecommendedMovie[]>([])

  useEffect(() => {
    const fetchData = async () => {
      const [trending, newRels, series, action, comedy] = await Promise.all([
        getTrendingMovies(),
        getNewReleases(),
        getMoviesByType("series"),
        getMoviesByGenre("accion"),
        getMoviesByGenre("comedia"),
      ])
      setTrendingMovies(trending)
      setNewReleases(newRels)
      setTopSeries(series)
      setActionMovies(action)
      setComedyMovies(comedy)
    }
    void fetchData()
  }, [])

  useEffect(() => {
    const fetchRecommendations = async () => {
      try {
        const response = await getRecommendations(10)
        console.log("[CatalogPage] recommendations response:", response)
        if (!response.success) {
          console.warn("[CatalogPage] recommendations failed:", response.errorMessage)
          return
        }
        if (!response.recommendations || response.recommendations.length === 0) {
          console.log("[CatalogPage] recommendations empty array")
          return
        }
        const results = await Promise.all(
          response.recommendations.map(async (rec: RecommendationItem) => {
            const movie = await getContentById(rec.contentId)
            if (!movie) return null
            return {
              movie,
              score: rec.score,
              reason: rec.reason,
              matchingGenres: rec.matchingGenres,
            }
          }),
        )
        setRecommendedMovies(results.filter(Boolean) as RecommendedMovie[])
      } catch (err) {
        console.error("[CatalogPage] recommendations error:", err)
        setRecommendedMovies([])
      }
    }
    void fetchRecommendations()
  }, [])

  return (
    <>
      <HeroBanner />
      <ContinueWatchingRow />
      {recommendedMovies.length > 0 && (
        <RecommendedMovieRow
          title="Recomendados para ti"
          recommendations={recommendedMovies}
        />
      )}
      {trendingMovies.length > 0 && (
        <MovieRow
          title="Tendencias Ahora"
          subtitle="Lo mas visto esta semana"
          movies={trendingMovies}
          viewAllLink="/peliculas?filter=trending"
        />
      )}
      {newReleases.length > 0 && (
        <MovieRow
          title="Nuevos Estrenos"
          subtitle="Recien llegados a la plataforma"
          movies={newReleases}
          viewAllLink="/peliculas?filter=new"
        />
      )}
      {topSeries.length > 0 && (
        <MovieRow
          title="Series Populares"
          subtitle="Las series que todos estan viendo"
          movies={topSeries}
          viewAllLink="/series"
        />
      )}
      {actionMovies.length > 0 && (
        <MovieRow
          title="Accion y Aventura"
          movies={actionMovies}
          viewAllLink="/peliculas?genre=accion"
        />
      )}
      {comedyMovies.length > 0 && (
        <MovieRow
          title="Comedias para Reir"
          movies={comedyMovies}
          viewAllLink="/peliculas?genre=comedia"
        />
      )}
    </>
  )
}
