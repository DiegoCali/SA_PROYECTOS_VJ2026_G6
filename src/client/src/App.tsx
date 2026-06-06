import { Outlet, Navigate, useLocation } from "react-router-dom"
import Navbar from "@/components/layout/Navbar"
import Footer from "@/components/layout/Footer"
import { useAuth } from "@/contexts/AuthContext"

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, activeProfile, isLoadingAuth } = useAuth()
  const location = useLocation()

  if (isLoadingAuth) {
    return null
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  if (!activeProfile) {
    return <Navigate to="/seleccionar-perfil" replace />
  }

  return <>{children}</>
}

export function App() {
  const { isAuthenticated, activeProfile, isLoadingAuth } = useAuth()
  const location = useLocation()

  if (isLoadingAuth) {
    return null
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  if (!activeProfile) {
    return <Navigate to="/seleccionar-perfil" replace />
  }

  return (
    <div className="min-h-svh bg-background">
      <Navbar />
      <Outlet />
      <Footer />
    </div>
  )
}

export default App
