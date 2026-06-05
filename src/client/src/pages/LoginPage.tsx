import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { Play, Eye, EyeOff, Mail, Lock } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useAuth } from "@/contexts/AuthContext"

export default function LoginPage() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const { login } = useAuth()
  const navigate = useNavigate()

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setIsLoading(true)

    setTimeout(() => {
      const result = login(email, password)
      if (result.success) {
        navigate("/seleccionar-perfil")
      } else {
        setError(result.error ?? "Error al iniciar sesion")
      }
      setIsLoading(false)
    }, 500)
  }

  const handleDemoLogin = () => {
    setEmail("demo@quetxal.tv")
    setPassword("123456")
    setError("")
    setIsLoading(true)

    setTimeout(() => {
      const result = login("demo@quetxal.tv", "123456")
      if (result.success) {
        navigate("/seleccionar-perfil")
      } else {
        setError(result.error ?? "Error al iniciar sesion")
      }
      setIsLoading(false)
    }, 500)
  }

  return (
    <div className="flex min-h-svh items-center justify-center bg-background px-4">
      <div className="w-full max-w-md space-y-8">
        <div className="text-center">
          <Link to="/" className="inline-flex items-center gap-2">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-accent">
              <Play className="h-6 w-6 fill-primary-foreground text-primary-foreground" />
            </div>
          </Link>
          <h1 className="mt-6 text-3xl font-bold text-foreground">
            Iniciar Sesion
          </h1>
          <p className="mt-2 text-muted-foreground">
            Bienvenido de vuelta a Quetxal TV
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-500">
              {error}
            </div>
          )}

          <div className="space-y-2">
            <label className="text-sm font-medium text-foreground">
              Correo electronico
            </label>
            <div className="relative">
              <Mail className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="email"
                placeholder="tu@correo.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-11 pl-10"
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-foreground">
              Contrasena
            </label>
            <div className="relative">
              <Lock className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type={showPassword ? "text" : "password"}
                placeholder="Tu contrasena"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-11 pr-10 pl-10"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <Button
            type="submit"
            className="w-full"
            size="lg"
            disabled={isLoading}
          >
            {isLoading ? "Iniciando..." : "Iniciar Sesion"}
          </Button>
        </form>

        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-border" />
          </div>
          <div className="relative flex justify-center text-sm">
            <span className="bg-background px-4 text-muted-foreground">o</span>
          </div>
        </div>

        <Button
          variant="outline"
          className="w-full"
          size="lg"
          onClick={handleDemoLogin}
          disabled={isLoading}
        >
          Usar cuenta demo
        </Button>

        <p className="text-center text-sm text-muted-foreground">
          No tienes cuenta?{" "}
          <Link
            to="/registro"
            className="font-medium text-primary hover:underline"
          >
            Registrate gratis
          </Link>
        </p>
      </div>
    </div>
  )
}
