import { useEffect, useState } from "react"
import HeroBanner from "@/components/features/HeroBanner"
import ContinueWatchingRow from "@/components/features/ContinueWatchingRow"
import MovieRow from "@/components/features/MovieRow"
import {
  getTrendingMovies,
  getNewReleases,
  getMoviesByType,
  getMoviesByGenre,
} from "@/api/movies.api"
import type { Movie } from "@/types/movie"

export default function CatalogPage() {
  const [trendingMovies, setTrendingMovies] = useState<Movie[]>([])
  const [newReleases, setNewReleases] = useState<Movie[]>([])
  const [topSeries, setTopSeries] = useState<Movie[]>([])
  const [actionMovies, setActionMovies] = useState<Movie[]>([])
  const [comedyMovies, setComedyMovies] = useState<Movie[]>([])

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

  return (
    <>
      <HeroBanner />
      <ContinueWatchingRow />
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
