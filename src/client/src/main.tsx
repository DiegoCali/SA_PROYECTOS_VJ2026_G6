import { StrictMode } from "react"
import { createRoot } from "react-dom/client"

import "./index.css"
import { ThemeProvider } from "@/components/theme-provider.tsx"
import { AuthProvider } from "@/contexts/AuthContext.tsx"
import { CurrencyProvider } from "@/contexts/CurrencyContext.tsx"
import { RatingProvider } from "@/contexts/RatingContext.tsx"
import { HistoryProvider } from "@/contexts/HistoryContext.tsx"
import { AppShell } from "@/AppShell.tsx"

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider>
      <AuthProvider>
        <CurrencyProvider>
          <RatingProvider>
            <HistoryProvider>
              <AppShell />
            </HistoryProvider>
          </RatingProvider>
        </CurrencyProvider>
      </AuthProvider>
    </ThemeProvider>
  </StrictMode>
)
