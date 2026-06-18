import { useState } from "react"
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom"
import { motion, AnimatePresence } from "framer-motion"
import {
  Play,
  Film,
  Tv,
  CalendarClock,
  LayoutDashboard,
  LogOut,
  Menu,
  X,
  ChevronRight,
  FileBarChart,
} from "lucide-react"
import { AdminProvider } from "@/contexts/AdminContext"
import { useAuth } from "@/contexts/AuthContext"

const navItems = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/admin/peliculas", label: "Peliculas", icon: Film },
  { to: "/admin/series", label: "Series", icon: Tv },
  { to: "/admin/estrenos", label: "Estrenos", icon: CalendarClock },
  { to: "/admin/reportes", label: "Reportes", icon: FileBarChart },
]

function SidebarContent({ onClose }: { onClose?: () => void }) {
  const location = useLocation()
  const navigate = useNavigate()
  const { logout } = useAuth()

  const isActive = (to: string, end?: boolean) =>
    end ? location.pathname === to : location.pathname.startsWith(to)

  const handleLogout = async () => {
    await logout()
    navigate("/login")
  }

  return (
    <div className="flex h-full flex-col">
      {/* Logo */}
      <div className="flex h-16 flex-shrink-0 items-center justify-between border-b border-border px-5">
        <Link to="/admin" className="flex items-center gap-2.5" onClick={onClose}>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
            <Play className="h-4 w-4 fill-primary-foreground text-primary-foreground" />
          </div>
          <div className="leading-tight">
            <span className="block text-sm font-bold text-foreground">
              Quetxal<span className="text-primary">TV</span>
            </span>
            <span className="block text-[10px] font-semibold tracking-widest text-muted-foreground uppercase">
              Admin
            </span>
          </div>
        </Link>
        {onClose && (
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 transition-colors hover:bg-muted lg:hidden"
          >
            <X className="h-4 w-4 text-muted-foreground" />
          </button>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 space-y-0.5 overflow-y-auto p-3">
        <p className="mb-3 px-3 pt-1 text-[10px] font-semibold tracking-widest text-muted-foreground uppercase">
          Menu
        </p>
        {navItems.map((item) => {
          const active = isActive(item.to, item.end)
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={onClose}
              className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                active
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <item.icon
                className={`h-4 w-4 shrink-0 ${active ? "text-primary" : "text-muted-foreground group-hover:text-foreground"}`}
              />
              <span className="flex-1">{item.label}</span>
              {active && <ChevronRight className="h-3 w-3 text-primary opacity-70" />}
            </Link>
          )
        })}
      </nav>

      {/* Logout */}
      <div className="shrink-0 border-t border-border p-4">
        <button
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-xl border border-destructive/20 bg-destructive/5 px-4 py-2.5 text-sm font-medium text-destructive transition-all hover:bg-destructive/10 hover:border-destructive/40"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          Cerrar sesion
        </button>
      </div>
    </div>
  )
}

export default function AdminLayout() {
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <AdminProvider>
      <div className="flex h-svh overflow-hidden bg-background">

        {/* Desktop sidebar — always visible */}
        <aside className="hidden w-64 shrink-0 border-r border-border bg-card lg:flex lg:flex-col">
          <SidebarContent />
        </aside>

        {/* Mobile overlay + drawer */}
        <AnimatePresence>
          {mobileOpen && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setMobileOpen(false)}
                className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
              />
              <motion.aside
                initial={{ x: "-100%" }}
                animate={{ x: 0 }}
                exit={{ x: "-100%" }}
                transition={{ type: "spring", stiffness: 300, damping: 30 }}
                className="fixed inset-y-0 left-0 z-50 w-64 border-r border-border bg-card lg:hidden"
              >
                <SidebarContent onClose={() => setMobileOpen(false)} />
              </motion.aside>
            </>
          )}
        </AnimatePresence>

        {/* Main content */}
        <div className="flex flex-1 flex-col overflow-hidden">
          {/* Mobile-only topbar */}
          <div className="flex h-14 shrink-0 items-center border-b border-border bg-card px-4 lg:hidden">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 transition-colors hover:bg-muted"
              aria-label="Abrir menu"
            >
              <Menu className="h-5 w-5 text-foreground" />
            </button>
            <div className="ml-3 flex items-center gap-2">
              <div className="flex h-6 w-6 items-center justify-center rounded-md bg-primary">
                <Play className="h-3 w-3 fill-primary-foreground text-primary-foreground" />
              </div>
              <span className="text-sm font-bold text-foreground">
                Quetxal<span className="text-primary">TV</span>
              </span>
              <span className="text-xs font-semibold tracking-widest text-muted-foreground uppercase">
                Admin
              </span>
            </div>
          </div>

          <main className="flex-1 overflow-y-auto p-5 md:p-8">
            <Outlet />
          </main>
        </div>
      </div>
    </AdminProvider>
  )
}