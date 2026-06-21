import { useEffect, useMemo, useState } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { Play, Check, Tv, Sparkles, Crown, ChevronDown } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  changeSubscriptionPlan,
  getPlans,
  getSubscriptionStatus,
  type SubscriptionPlan,
} from "@/api/subscription.api"
import { useAuth } from "@/contexts/AuthContext"
import { useCurrency } from "@/contexts/CurrencyContext"
import { CURRENCIES } from "@/data/currencies"

const PLAN_ICONS = {
  basico: Tv,
  estandar: Sparkles,
  premium: Crown,
} as const

function getPlanIcon(planName: string) {
  const normalizedName = planName.toLowerCase()
  if (normalizedName.includes("premium")) return PLAN_ICONS.premium
  if (normalizedName.includes("estandar")) return PLAN_ICONS.estandar
  return PLAN_ICONS.basico
}

function getPlanFeatures(plan: SubscriptionPlan) {
  const features = [
    `Hasta ${plan.maxPerfiles} perfil${plan.maxPerfiles === 1 ? "" : "es"}`,
    `Calidad ${plan.calidadVideo}`,
    plan.descripcion,
  ]
  if (plan.nombre.toLowerCase().includes("premium")) {
    features.push("Watch Party: mira contenido en vivo y sincronizado con otros usuarios")
  }
  return features
}

function getCurrencySymbol(code: string) {
  return CURRENCIES.find((currency) => currency.code === code)?.symbol ?? code
}

export default function PlansPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { updatePlan } = useAuth()
  const {
    currency,
    currencies,
    exchangeRates,
    isLoadingRates,
    setCurrency,
  } = useCurrency()
  const source = searchParams.get("source") ?? "registro"

  const [plans, setPlans] = useState<SubscriptionPlan[]>([])
  const [selectedPlan, setSelectedPlan] = useState("")
  const [activePlanId, setActivePlanId] = useState("")
  const [error, setError] = useState("")
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [successMessage, setSuccessMessage] = useState("")

  useEffect(() => {
    let cancelled = false

    async function loadPlans() {
      setIsLoading(true)
      setError("")

      try {
        const response = await getPlans(currency.code)
        if (cancelled) return

        const activePlans = response.plans.filter((plan) => plan.activo)
        let activePlanId = ""

        try {
          const status = await getSubscriptionStatus()
          activePlanId = status.active ? status.planId : ""
        } catch {
          activePlanId = ""
        }

        setPlans(activePlans)
        setActivePlanId(activePlanId)
        setSelectedPlan((currentSelectedPlan) =>
          currentSelectedPlan && activePlans.some((plan) => plan.id === currentSelectedPlan)
            ? currentSelectedPlan
            : activePlanId && activePlans.some((plan) => plan.id === activePlanId)
              ? activePlanId
              : activePlans[0]?.id ?? ""
        )
      } catch (loadError) {
        if (cancelled) return

        setPlans([])
        setSelectedPlan("")
        setError(loadError instanceof Error ? loadError.message : "No se pudieron cargar los planes")
      } finally {
        if (!cancelled) {
          setIsLoading(false)
        }
      }
    }

    void loadPlans()

    return () => {
      cancelled = true
    }
  }, [currency.code])

  const selectedPlanData = useMemo(
    () => plans.find((plan) => plan.id === selectedPlan),
    [plans, selectedPlan]
  )

  const handleContinue = () => {
    if (!selectedPlan) return
    navigate(`/pago?plan=${selectedPlan}&source=${source}&currency=${currency.code}`)
  }

  const handleChangePlan = async () => {
    if (!selectedPlan || !selectedPlanData) return
    if (selectedPlan === activePlanId) {
      setError("Ya tienes ese plan activo")
      return
    }

    setIsSubmitting(true)
    setError("")
    setSuccessMessage("")

    try {
      const response = await changeSubscriptionPlan(selectedPlan)
      const status = await getSubscriptionStatus()
      updatePlan(selectedPlanData.nombre, status.maxProfiles)
      setActivePlanId(selectedPlan)
      setSuccessMessage(response.message || `Plan cambiado a ${selectedPlanData.nombre}`)
      setTimeout(() => navigate("/cuenta"), 1200)
    } catch (changeError) {
      setError(
        changeError instanceof Error ? changeError.message : "No se pudo cambiar el plan"
      )
    } finally {
      setIsSubmitting(false)
    }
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

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <span className="text-sm text-muted-foreground">Moneda:</span>
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="gap-2">
                  {currency.flag} {currency.country}
                  <ChevronDown className="h-4 w-4 opacity-60" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="center"
                className="w-44 rounded-xl border border-border bg-card shadow-md before:hidden"
              >
                {currencies.map((item) => (
                  <DropdownMenuItem
                    key={item.code}
                    onClick={() => setCurrency(item.code)}
                    className="gap-2 rounded-lg"
                  >
                    <Check
                      className={`h-4 w-4 ${currency.code === item.code ? "opacity-100" : "opacity-0"}`}
                    />
                    {item.flag} {item.country}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="mt-4 rounded-2xl border border-border/60 bg-card p-4 text-sm">
            <p className="font-medium text-foreground">Tipo de cambio de referencia</p>
            <p className="mt-1 text-muted-foreground">
              Moneda base del sistema: <span className="font-medium text-foreground">GTQ</span>
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              {currencies
                .filter((item) => item.code !== "GTQ")
                .map((item) => (
                  <Badge
                    key={item.code}
                    variant={item.code === currency.code ? "default" : "secondary"}
                    className="rounded-full px-3 py-1"
                  >
                    1 GTQ = {isLoadingRates ? "..." : `${(exchangeRates[item.code] ?? 1).toFixed(4)} ${item.code}`}
                  </Badge>
                ))}
            </div>
          </div>
        </div>

        {error && (
          <div className="mb-6 rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-500">
            {error}
          </div>
        )}

        {successMessage && (
          <div className="mb-6 rounded-lg border border-green-500/20 bg-green-500/10 p-3 text-sm text-green-600">
            {successMessage}
          </div>
        )}

        {isLoading && (
          <div className="py-12 text-center text-muted-foreground">
            Cargando planes...
          </div>
        )}

        {!isLoading && plans.length > 0 && (
          <div className="grid gap-6 md:grid-cols-3">
          {plans.map((plan) => {
            const Icon = getPlanIcon(plan.nombre)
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
                {plan.id === activePlanId && (
                  <div className="absolute top-4 left-4">
                    <Badge variant="secondary">Plan actual</Badge>
                  </div>
                )}

                {plan.maxPerfiles >= 3 && (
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
                  <Icon className="h-6 w-6 text-primary" />
                </div>

                <h2 className="text-xl font-bold text-foreground">
                  {plan.nombre}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {plan.descripcion}
                </p>

                <div className="my-4">
                  <span className="text-3xl font-bold text-foreground">
                    {getCurrencySymbol(plan.codigoMoneda)}
                    {plan.precioMonto.toFixed(2)}
                  </span>
                  <span className="text-muted-foreground">/mes</span>
                </div>

                <ul className="space-y-2">
                  {getPlanFeatures(plan).map((feature) => (
                    <li
                      key={feature}
                      className="flex items-center gap-2 text-sm text-foreground"
                    >
                      <Check className="h-4 w-4 flex-shrink-0 text-primary" />
                      {feature}
                    </li>
                  ))}
                </ul>
              </button>
            )
          })}
          </div>
        )}

        {!isLoading && plans.length === 0 && !error && (
          <div className="py-12 text-center text-muted-foreground">
            No hay planes disponibles en este momento.
          </div>
        )}

        <div className="mt-10 flex flex-col items-center gap-3">
          {source === "cuenta" ? (
            <Button
              size="lg"
              className="w-full max-w-sm text-base"
              onClick={handleChangePlan}
              disabled={!selectedPlanData || isSubmitting || selectedPlan === activePlanId}
            >
              {isSubmitting
                ? "Actualizando plan..."
                : selectedPlan === activePlanId
                  ? `Ya tienes ${selectedPlanData?.nombre ?? "este plan"}`
                  : `Cambiar a ${selectedPlanData?.nombre ?? "plan seleccionado"}`}
            </Button>
          ) : (
            <Button
              size="lg"
              className="w-full max-w-sm text-base"
              onClick={handleContinue}
              disabled={!selectedPlanData}
            >
              Continuar con plan {selectedPlanData?.nombre ?? "seleccionado"}
            </Button>
          )}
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
