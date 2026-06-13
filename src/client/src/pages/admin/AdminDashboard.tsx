import { Link } from "react-router-dom"
import { Film, Tv, CalendarClock, Clock } from "lucide-react"
import { useAdmin } from "@/contexts/AdminContext"

export default function AdminDashboard() {
  const { movies, scheduledPremieres } = useAdmin()

  const totalMovies = movies.filter((m) => m.type === "movie").length
  const totalSeries = movies.filter((m) => m.type === "series").length
  const upcomingCount = scheduledPremieres.filter((p) => p.status === "scheduled").length

  const upcoming = scheduledPremieres
    .filter((p) => p.status === "scheduled")
    .sort(
      (a, b) =>
        new Date(`${a.premiereDate}T${a.premiereTime}`).getTime() -
        new Date(`${b.premiereDate}T${b.premiereTime}`).getTime()
    )
    .slice(0, 4)

  return (
    <div className="space-y-8">
      {/* Page heading */}
      <div>
        <h1 className="text-2xl font-bold text-foreground">Panel de administracion</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Gestion de contenido y estrenos de QuetxalTV
        </p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="flex items-center gap-4 rounded-2xl border border-border bg-card p-5">
          <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-primary/10">
            <Film className="h-5 w-5 text-primary" />
          </div>
          <div>
            <p className="text-3xl font-bold text-foreground">{totalMovies}</p>
            <p className="text-sm text-muted-foreground">Peliculas</p>
          </div>
        </div>

        <div className="flex items-center gap-4 rounded-2xl border border-border bg-card p-5">
          <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-primary/10">
            <Tv className="h-5 w-5 text-primary" />
          </div>
          <div>
            <p className="text-3xl font-bold text-foreground">{totalSeries}</p>
            <p className="text-sm text-muted-foreground">Series</p>
          </div>
        </div>

        <div className="flex items-center gap-4 rounded-2xl border border-border bg-card p-5">
          <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-primary/10">
            <CalendarClock className="h-5 w-5 text-primary" />
          </div>
          <div>
            <p className="text-3xl font-bold text-foreground">{upcomingCount}</p>
            <p className="text-sm text-muted-foreground">Estrenos programados</p>
          </div>
        </div>
      </div>

      {/* Upcoming premieres */}
      {upcoming.length > 0 && (
        <div>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Proximos estrenos
            </h2>
            <Link
              to="/admin/estrenos"
              className="text-xs font-medium text-primary hover:underline"
            >
              Ver todos
            </Link>
          </div>
          <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">
            {upcoming.map((premiere) => {
              const movie = movies.find((m) => m.id === premiere.movieId)
              const dateObj = new Date(`${premiere.premiereDate}T${premiere.premiereTime}`)
              const formattedDate = dateObj.toLocaleDateString("es-GT", {
                weekday: "short",
                day: "numeric",
                month: "long",
                year: "numeric",
              })
              return (
                <div key={premiere.id} className="flex items-center gap-4 px-5 py-3.5">
                  {/* Date badge */}
                  <div className="flex-shrink-0 w-10 text-center">
                    <p className="text-xl font-bold leading-none text-foreground">
                      {dateObj.getDate()}
                    </p>
                    <p className="text-[10px] font-semibold uppercase text-muted-foreground">
                      {dateObj.toLocaleDateString("es-GT", { month: "short" })}
                    </p>
                  </div>

                  <div className="h-10 w-px flex-shrink-0 rounded-full bg-border" />

                  {movie && (
                    <img
                      src={movie.poster}
                      alt={movie.title}
                      className="h-12 w-8 flex-shrink-0 rounded-lg object-cover"
                    />
                  )}

                  <div className="flex-1 min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {premiere.title}
                    </p>
                    <div className="flex items-center gap-1.5 mt-0.5 text-xs text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      <span>{premiere.premiereTime} hrs</span>
                      <span className="text-border">·</span>
                      <span className="capitalize hidden sm:inline">{formattedDate}</span>
                    </div>
                  </div>

                  <span className="flex-shrink-0 rounded-full bg-chart-3/15 px-2.5 py-1 text-[10px] font-semibold text-chart-3">
                    Programado
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}