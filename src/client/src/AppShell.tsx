import { RouterProvider } from "react-router-dom"
import { useAuth } from "@/contexts/AuthContext"
import { adminRouter } from "@/router/admin.router"
import { clientRouter } from "@/router/app.router"

export function AppShell() {
  const { isAuthenticated, isAdmin, isLoadingAuth } = useAuth()

  if (isLoadingAuth) {
    return (
      <div className="flex min-h-svh items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  }

  if (isAuthenticated && isAdmin) {
    return <RouterProvider router={adminRouter} />
  }

  return <RouterProvider router={clientRouter} />
}
