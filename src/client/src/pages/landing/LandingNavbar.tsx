import { Link } from "react-router-dom"
import { Play } from "lucide-react"
import { Button } from "@/components/ui/button"

export default function LandingNavbar() {
  return (
    <nav className="fixed top-0 right-0 left-0 z-50 border-b border-border/50 bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 md:px-6">
        <Link to="/" className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-accent">
            <Play className="h-4 w-4 fill-primary-foreground text-primary-foreground" />
          </div>
          <span className="text-xl font-bold text-foreground">
            Quetxal<span className="text-primary">TV</span>
          </span>
        </Link>

        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" asChild>
            <Link to="/login">Iniciar Sesion</Link>
          </Button>
          <Button size="sm" asChild>
            <Link to="/registro">Registrarse</Link>
          </Button>
        </div>
      </div>
    </nav>
  )
}
