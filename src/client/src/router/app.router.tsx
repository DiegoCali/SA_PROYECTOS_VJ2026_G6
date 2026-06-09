import { createBrowserRouter } from "react-router-dom"
import App, { ProtectedRoute } from "@/App"
import CatalogPage from "@/pages/CatalogPage"
import MoviesPage from "@/pages/MoviesPage"
import SeriesPage from "@/pages/SeriesPage"
import MovieDetailPage from "@/pages/MovieDetailPage"
import WatchPage from "@/pages/WatchPage"
import LoginPage from "@/pages/LoginPage"
import RegisterPage from "@/pages/RegisterPage"
import ProfileSelectPage from "@/pages/ProfileSelectPage"
import AccountPage from "@/pages/AccountPage"
import HistoryPage from "@/pages/HistoryPage"
import LandingPage from "@/pages/LandingPage"
import PlansPage from "@/pages/PlansPage"
import PaymentPage from "@/pages/PaymentPage"
import ErrorPage from "@/pages/ErrorPage"
import SearchPage from "@/pages/SearchPage"

export const appRouter = createBrowserRouter([
  {
    path: "/",
    element: <LandingPage />,
  },
  {
    path: "/catalogo",
    element: <App />,
    errorElement: <ErrorPage />,
    children: [
      {
        index: true,
        element: <CatalogPage />,
      },
    ],
  },
  {
    path: "/peliculas",
    element: <App />,
    errorElement: <ErrorPage />,
    children: [
      {
        index: true,
        element: <MoviesPage />,
      },
    ],
  },
  {
    path: "/series",
    element: <App />,
    errorElement: <ErrorPage />,
    children: [
      {
        index: true,
        element: <SeriesPage />,
      },
    ],
  },
  {
    path: "/pelicula/:id",
    element: <App />,
    errorElement: <ErrorPage />,
    children: [
      {
        index: true,
        element: <MovieDetailPage />,
      },
    ],
  },
  {
    path: "/cuenta",
    element: <App />,
    errorElement: <ErrorPage />,
    children: [
      {
        index: true,
        element: <AccountPage />,
      },
    ],
  },
  {
    path: "/historial",
    element: <App />,
    errorElement: <ErrorPage />,
    children: [
      {
        index: true,
        element: <HistoryPage />,
      },
    ],
  },
  {
    path: "/buscar",
    element: <App />,
    errorElement: <ErrorPage />,
    children: [
      {
        index: true,
        element: <SearchPage />,
      },
    ],
  },
  {
    path: "/elegir-plan",
    element: <PlansPage />,
  },
  {
    path: "/pago",
    element: <PaymentPage />,
  },
  {
    path: "/login",
    element: <LoginPage />,
  },
  {
    path: "/registro",
    element: <RegisterPage />,
  },
  {
    path: "/seleccionar-perfil",
    element: <ProfileSelectPage />,
  },
  {
    path: "/ver/:id",
    element: (
      <ProtectedRoute>
        <WatchPage />
      </ProtectedRoute>
    ),
  },
])
