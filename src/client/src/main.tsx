import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { RouterProvider } from "react-router-dom"

import "./index.css"
import { ThemeProvider } from "@/components/theme-provider.tsx"
import { AuthProvider } from "@/contexts/AuthContext.tsx"
import { CurrencyProvider } from "@/contexts/CurrencyContext.tsx"
import { RatingProvider } from "@/contexts/RatingContext.tsx"
import { HistoryProvider } from "@/contexts/HistoryContext.tsx"
import { appRouter } from "@/router/app.router.tsx"

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider>
      <AuthProvider>
        <CurrencyProvider>
          <RatingProvider>
            <HistoryProvider>
              <RouterProvider router={appRouter} />
            </HistoryProvider>
          </RatingProvider>
        </CurrencyProvider>
      </AuthProvider>
    </ThemeProvider>
  </StrictMode>
)
