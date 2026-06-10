import { ShieldX, ArrowLeft, Home } from "lucide-react"
import { Link, useRouteError, isRouteErrorResponse } from "react-router-dom"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/contexts/AuthContext"

export default function ErrorPage() {
  const error = useRouteError()
  const { isAuthenticated } = useAuth()
  const home = isAuthenticated ? "/catalogo" : "/"

  let status = 404
  let title = "Página no encontrada"
  let message = "Lo sentimos, la página que buscas no existe o fue movida."

  if (isRouteErrorResponse(error)) {
    status = error.status
    if (error.status === 403) {
      title = "Acceso denegado"
      message =
        "No tienes permisos para acceder a esta página. Inicia sesión o contacta al administrador."
    } else if (error.status === 500) {
      title = "Error del servidor"
      message = "Algo salió mal. Por favor intenta de nuevo más tarde."
    }
  }

  return (
    <div className="flex min-h-svh items-center justify-center bg-background px-4">
      <div className="mx-auto max-w-md text-center">
        <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-destructive/10">
          <ShieldX className="h-10 w-10 text-destructive" />
        </div>

        <p className="mb-2 text-6xl font-bold text-primary">{status}</p>
        <h1 className="mb-3 text-2xl font-bold text-foreground">{title}</h1>
        <p className="mb-8 text-muted-foreground">{message}</p>

        <div className="flex flex-col justify-center gap-3 sm:flex-row">
          <Button variant="outline" asChild>
            <Link to={home} className="gap-2">
              <ArrowLeft className="h-4 w-4" />
              Volver atrás
            </Link>
          </Button>
          <Button asChild>
            <Link to={home} className="gap-2">
              <Home className="h-4 w-4" />
              Ir al inicio
            </Link>
          </Button>
        </div>
      </div>
    </div>
  )
}
