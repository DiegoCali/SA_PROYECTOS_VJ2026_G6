import { useState } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { Play, Check, Tv, Sparkles, Crown } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { useAuth } from "@/contexts/AuthContext"

const plans = [
  {
    id: "basico",
    name: "Basico",
    price: 49,
    description: "Perfecto para empezar",
    icon: Tv,
    features: [
      "Catalogo completo",
      "Calidad HD (720p)",
      "1 dispositivo",
      "Movil y tablet",
    ],
  },
  {
    id: "estandar",
    name: "Estandar",
    price: 79,
    description: "La mejor opcion familiar",
    icon: Sparkles,
    popular: true,
    features: [
      "Todo lo de Basico",
      "Full HD (1080p)",
      "2 dispositivos",
      "Descargas offline (10)",
      "Smart TV",
    ],
  },
  {
    id: "premium",
    name: "Premium",
    price: 129,
    description: "Experiencia sin limites",
    icon: Crown,
    features: [
      "Todo lo de Estandar",
      "4K Ultra HD + HDR",
      "4 dispositivos",
      "Descargas ilimitadas",
      "Contenido exclusivo",
    ],
  },
]

export default function PlansPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const source = searchParams.get("source") ?? "registro"

  const [selectedPlan, setSelectedPlan] = useState(user?.plan ?? "basico")

  const handleContinue = () => {
    navigate(`/pago?plan=${selectedPlan}&source=${source}`)
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <header className="border-b border-border/50 bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 md:px-6">
          <Link to="/" className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-accent">
              <Play className="h-4 w-4 fill-primary-foreground text-primary-foreground" />
            </div>
            <span className="text-xl font-bold">
              Quetxal<span className="text-primary">TV</span>
            </span>
          </Link>

          {source === "registro" && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                2
              </span>
              <span>Elige tu plan</span>
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-12 md:px-6">
        <div className="mb-10 text-center">
          <h1 className="text-3xl font-bold text-foreground md:text-4xl">
            Elige tu plan
          </h1>
          <p className="mt-3 text-muted-foreground">
            Sin contratos. Cancela cuando quieras.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {plans.map((plan) => {
            const isSelected = selectedPlan === plan.id
            return (
              <button
                key={plan.id}
                onClick={() => setSelectedPlan(plan.id)}
                className={`relative rounded-2xl border p-6 text-left transition-all hover:shadow-lg ${
                  isSelected
                    ? "border-primary bg-primary/5 shadow-lg shadow-primary/10"
                    : "border-border bg-card hover:border-primary/40"
                }`}
              >
                {plan.popular && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <Badge className="bg-primary text-primary-foreground shadow">
                      Mas Popular
                    </Badge>
                  </div>
                )}

                {isSelected && (
                  <div className="absolute top-4 right-4 flex h-6 w-6 items-center justify-center rounded-full bg-primary">
                    <Check className="h-3.5 w-3.5 text-primary-foreground" />
                  </div>
                )}

                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
                  <plan.icon className="h-6 w-6 text-primary" />
                </div>

                <h2 className="text-xl font-bold text-foreground">
                  {plan.name}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {plan.description}
                </p>

                <div className="my-4">
                  <span className="text-3xl font-bold text-foreground">
                    Q{plan.price}
                  </span>
                  <span className="text-muted-foreground">/mes</span>
                </div>

                <ul className="space-y-2">
                  {plan.features.map((f) => (
                    <li
                      key={f}
                      className="flex items-center gap-2 text-sm text-foreground"
                    >
                      <Check className="h-4 w-4 flex-shrink-0 text-primary" />
                      {f}
                    </li>
                  ))}
                </ul>
              </button>
            )
          })}
        </div>

        <div className="mt-10 flex flex-col items-center gap-3">
          <Button
            size="lg"
            className="w-full max-w-sm text-base"
            onClick={handleContinue}
          >
            Continuar con plan {plans.find((p) => p.id === selectedPlan)?.name}
          </Button>
          {source === "registro" && (
            <button
              onClick={() => navigate("/seleccionar-perfil")}
              className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              Omitir por ahora (quedar en plan Basico)
            </button>
          )}
        </div>
      </main>
    </div>
  )
}
