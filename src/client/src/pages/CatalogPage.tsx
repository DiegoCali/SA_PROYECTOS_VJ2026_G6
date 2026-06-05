import HeroBanner from "@/components/features/HeroBanner"
import ContinueWatchingRow from "@/components/features/ContinueWatchingRow"
import MovieRow from "@/components/features/MovieRow"
import {
  getTrendingMovies,
  getNewReleases,
  getMoviesByType,
  getMoviesByGenre,
} from "@/api/movies.api"

const trendingMovies = getTrendingMovies()
const newReleases = getNewReleases()
const topSeries = getMoviesByType("series")
const actionMovies = getMoviesByGenre("accion")
const comedyMovies = getMoviesByGenre("comedia")

export default function CatalogPage() {
  return (
    <>
      <HeroBanner />
      <ContinueWatchingRow />
      <MovieRow
        title="Tendencias Ahora"
        subtitle="Lo mas visto esta semana"
        movies={trendingMovies}
        viewAllLink="/peliculas?filter=trending"
      />
      <MovieRow
        title="Nuevos Estrenos"
        subtitle="Recien llegados a la plataforma"
        movies={newReleases}
        viewAllLink="/peliculas?filter=new"
      />
      <MovieRow
        title="Series Populares"
        subtitle="Las series que todos estan viendo"
        movies={topSeries}
        viewAllLink="/series"
      />
      <MovieRow
        title="Accion y Aventura"
        movies={actionMovies}
        viewAllLink="/peliculas?genre=accion"
      />
      <MovieRow
        title="Comedias para Reir"
        movies={comedyMovies}
        viewAllLink="/peliculas?genre=comedia"
      />
    </>
  )
}
