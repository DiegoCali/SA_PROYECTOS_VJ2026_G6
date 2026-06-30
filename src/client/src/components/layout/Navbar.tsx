import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Search,
  User,
  Sun,
  Moon,
  Menu,
  X,
  Play,
  Tv,
  Film,
  History,
  Download,
  LogOut,
  Settings,
  ChevronDown,
} from "lucide-react"
import { useState } from "react"
import { Link, useNavigate, useLocation } from "react-router-dom"
import { motion, AnimatePresence } from "framer-motion"
import { useTheme } from "@/components/theme-provider"
import { useAuth } from "@/contexts/AuthContext"
import { usePremiumStatus } from "@/hooks/usePremiumStatus"
import { isImageAvatar, getInitialLetter } from "@/types/auth"

export default function Navbar() {
  const [searchValue, setSearchValue] = useState("")
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const { theme, setTheme } = useTheme()
  const { activeProfile, profiles, selectProfile, logout } = useAuth()
  const { isPremium } = usePremiumStatus()
  const navigate = useNavigate()
  const location = useLocation()

  const toggleTheme = () => {
    if (theme === "dark") {
      setTheme("light")
    } else if (theme === "light") {
      setTheme("dark")
    } else {
      const isDark = document.documentElement.classList.contains("dark")
      setTheme(isDark ? "light" : "dark")
    }
  }

  const baseNavLinks = [
    { to: "/peliculas", label: "Peliculas", icon: Film },
    { to: "/series", label: "Series", icon: Tv },
    { to: "/historial", label: "Historial", icon: History },
    { to: "/descargas", label: "Descargas", icon: Download },
  ]
  const navLinks = isPremium
    ? baseNavLinks
    : baseNavLinks.filter((l) => l.to !== "/descargas")

  const isActive = (path: string) => {
    if (path === "/") return location.pathname === "/"
    return location.pathname.startsWith(path)
  }

  const handleLogout = async () => {
    await logout()
    navigate("/login")
  }

  const profileAvatar = activeProfile?.avatar ?? "U"
  const profileAvatarColor = activeProfile?.avatarColor ?? "bg-purple-500"

  return (
    <nav className="fixed top-0 right-0 left-0 z-50 h-16 border-b border-border bg-card/80 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-4 px-4 md:px-6">
        <div className="flex flex-shrink-0 items-center gap-6">
          <button
            className="p-1.5 md:hidden"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5 text-foreground" />
            ) : (
              <Menu className="h-5 w-5 text-foreground" />
            )}
          </button>

          <Link to="/catalogo" className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-accent">
              <Play className="h-4 w-4 fill-primary-foreground text-primary-foreground" />
            </div>
            <span className="hidden text-xl font-bold text-foreground sm:inline">
              Quetxal<span className="text-primary">TV</span>
            </span>
          </Link>

          <div className="hidden items-center gap-1 md:flex">
            {navLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  isActive(link.to)
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <link.icon className="h-4 w-4" />
                {link.label}
              </Link>
            ))}
          </div>
        </div>

        <div className="mx-auto hidden max-w-md flex-1 sm:flex">
          <form
            className="relative w-full"
            onSubmit={(e) => {
              e.preventDefault()
              if (searchValue.trim()) {
                navigate(`/buscar?q=${encodeURIComponent(searchValue.trim())}`)
                setSearchValue("")
              }
            }}
          >
            <Input
              type="text"
              placeholder="Buscar peliculas, series..."
              value={searchValue}
              onChange={(e) => setSearchValue(e.target.value)}
              className="h-10 w-full rounded-full pr-12 pl-4"
            />
            <button className="absolute top-1/2 right-1 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-primary transition-colors hover:bg-primary/80">
              <Search className="h-4 w-4 text-primary-foreground" />
            </button>
          </form>
        </div>

        <div className="flex flex-shrink-0 items-center gap-2 sm:gap-3">
          <button
            onClick={toggleTheme}
            className="rounded-full p-2 transition-colors hover:bg-muted"
            aria-label="Cambiar tema"
          >
            {theme === "dark" ||
            (theme === "system" &&
              document.documentElement.classList.contains("dark")) ? (
              <Sun className="h-5 w-5 text-foreground" />
            ) : (
              <Moon className="h-5 w-5 text-foreground" />
            )}
          </button>

          <div className="relative">
            <button
              onClick={() => setProfileMenuOpen(!profileMenuOpen)}
              className="flex items-center gap-2 rounded-lg p-1.5 transition-colors hover:bg-muted"
            >
              <div
                className={`flex h-8 w-8 items-center justify-center overflow-hidden rounded-full text-sm font-bold text-white ${profileAvatarColor}`}
              >
                {isImageAvatar(profileAvatar) ? (
                  <img
                    src={profileAvatar}
                    alt={activeProfile?.name ?? ""}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  getInitialLetter(activeProfile?.name ?? "U")
                )}
              </div>
              <ChevronDown className="hidden h-4 w-4 text-muted-foreground sm:block" />
            </button>

            <AnimatePresence>
              {profileMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setProfileMenuOpen(false)}
                  />
                  <motion.div
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    className="absolute right-0 z-50 mt-2 w-56 overflow-hidden rounded-xl border border-border bg-card shadow-xl"
                  >
                    <div className="border-b border-border p-3">
                      <p className="text-sm font-semibold text-foreground">
                        {activeProfile?.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {profiles.length} perfiles activos
                      </p>
                    </div>

                    <div className="p-1">
                      <p className="px-3 py-1.5 text-xs font-medium text-muted-foreground">
                        Cambiar perfil
                      </p>
                      {profiles
                        .filter((p) => p.id !== activeProfile?.id)
                        .map((profile) => (
                          <button
                            key={profile.id}
                            onClick={async () => {
                              const result = await selectProfile(profile.id)
                              if (result.success) {
                                setProfileMenuOpen(false)
                              }
                            }}
                            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors hover:bg-muted"
                          >
                            <span
                              className={`flex h-7 w-7 items-center justify-center overflow-hidden rounded-full text-xs font-bold text-white ${profile.avatarColor}`}
                            >
                              {isImageAvatar(profile.avatar) ? (
                                <img
                                  src={profile.avatar}
                                  alt={profile.name}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                getInitialLetter(profile.name)
                              )}
                            </span>
                            {profile.name}
                          </button>
                        ))}
                    </div>

                    <div className="border-t border-border p-1">
                      <Link
                        to="/seleccionar-perfil"
                        onClick={() => setProfileMenuOpen(false)}
                        className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors hover:bg-muted"
                      >
                        <User className="h-4 w-4" />
                        Gestionar perfiles
                      </Link>
                      <Link
                        to="/historial"
                        onClick={() => setProfileMenuOpen(false)}
                        className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors hover:bg-muted"
                      >
                        <History className="h-4 w-4" />
                        Historial
                      </Link>
                      <Link
                        to="/cuenta"
                        onClick={() => setProfileMenuOpen(false)}
                        className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors hover:bg-muted"
                      >
                        <Settings className="h-4 w-4" />
                        Mi cuenta
                      </Link>
                      <button
                        onClick={handleLogout}
                        className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-red-500 transition-colors hover:bg-red-500/10"
                      >
                        <LogOut className="h-4 w-4" />
                        Cerrar sesion
                      </button>
                    </div>
                  </motion.div>
                </>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden border-b border-border bg-card md:hidden"
          >
            <div className="space-y-3 p-4">
              <form
                className="relative sm:hidden"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (searchValue.trim()) {
                    navigate(`/buscar?q=${encodeURIComponent(searchValue.trim())}`)
                    setSearchValue("")
                    setMobileMenuOpen(false)
                  }
                }}
              >
                <Input
                  type="text"
                  placeholder="Buscar peliculas, series..."
                  value={searchValue}
                  onChange={(e) => setSearchValue(e.target.value)}
                  className="h-10 w-full rounded-full pr-12 pl-4"
                />
                <button
                  type="submit"
                  className="absolute top-1/2 right-1 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-primary"
                >
                  <Search className="h-4 w-4 text-primary-foreground" />
                </button>
              </form>

              <div className="space-y-1">
                {navLinks.map((link) => (
                  <Link
                    key={link.to}
                    to={link.to}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2.5 font-medium transition-colors ${
                      isActive(link.to)
                        ? "bg-primary/10 text-primary"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    }`}
                  >
                    <link.icon className="h-5 w-5" />
                    {link.label}
                  </Link>
                ))}
              </div>

              <div className="flex gap-2 border-t border-border pt-3">
                <Button variant="ghost" className="flex-1 gap-2" asChild>
                  <Link to="/cuenta" onClick={() => setMobileMenuOpen(false)}>
                    <Settings className="h-4 w-4" /> Cuenta
                  </Link>
                </Button>
                <Button
                  variant="outline"
                  className="flex-1 gap-2 text-red-500"
                  onClick={() => {
                    handleLogout()
                    setMobileMenuOpen(false)
                  }}
                >
                  <LogOut className="h-4 w-4" /> Salir
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  )
}
