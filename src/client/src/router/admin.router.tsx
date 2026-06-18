import { createBrowserRouter, Navigate } from "react-router-dom"
import AdminLayout from "@/pages/admin/AdminLayout"
import AdminDashboard from "@/pages/admin/AdminDashboard"
import AdminMoviesPage from "@/pages/admin/AdminMoviesPage"
import AdminSeriesPage from "@/pages/admin/AdminSeriesPage"
import AdminPremieresPage from "@/pages/admin/AdminPremieresPage"
import AdminReportsPage from "@/pages/admin/AdminReportsPage"
import ErrorPage from "@/pages/ErrorPage"

export const adminRouter = createBrowserRouter([
  {
    path: "/admin",
    element: <AdminLayout />,
    errorElement: <ErrorPage />,
    children: [
      { index: true,       element: <AdminDashboard /> },
      { path: "peliculas", element: <AdminMoviesPage /> },
      { path: "series",    element: <AdminSeriesPage /> },
      { path: "estrenos",  element: <AdminPremieresPage /> },
      { path: "reportes",  element: <AdminReportsPage /> },
    ],
  },
  { path: "*", element: <Navigate to="/admin" replace /> },
])
