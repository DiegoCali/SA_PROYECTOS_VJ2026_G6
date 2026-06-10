import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { Check, ChevronDown, Crown, Sparkles, Tv } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { motion } from "framer-motion"
import { useCurrency } from "@/contexts/CurrencyContext"
import { getPlans, type SubscriptionPlan } from "@/api/subscription.api"
import { CURRENCIES } from "@/data/currencies"

const PLAN_ICONS = {
  basico: Tv,
  estandar: Sparkles,
  premium: Crown,
} as const

function getPlanIcon(planName: string) {
  const name = planName.toLowerCase()
  if (name.includes("premium")) return PLAN_ICONS.premium
  if (name.includes("estandar")) return PLAN_ICONS.estandar
  return PLAN_ICONS.basico
}

function getCurrencySymbol(code: string) {
  return CURRENCIES.find((c) => c.code === code)?.symbol ?? code
}

export default function PricingSection() {
  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">("monthly")
  const [plans, setPlans] = useState<SubscriptionPlan[]>([])
  const [isLoading, setIsLoading] = useState(true)

  const {
    currency,
    currencies,
    exchangeRates,
    isLoadingRates,
    setCurrency,
  } = useCurrency()

  useEffect(() => {
    let cancelled = false

    async function loadPlans() {
      setIsLoading(true)
      try {
        const response = await getPlans(currency.code)
        if (!cancelled) {
          setPlans(response.plans.filter((p) => p.activo))
        }
      } catch {
        if (!cancelled) setPlans([])
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    void loadPlans()
    return () => { cancelled = true }
  }, [currency.code])

  const getDisplayPrice = (plan: SubscriptionPlan) => {
    const base = plan.precioMonto
    return billingCycle === "yearly" ? Math.round(base * 10) : base
  }

  return (
    <section className="border-t border-border bg-muted/30 py-16 md:py-24">
      <div className="mx-auto max-w-6xl px-4 md:px-6">
        <div className="mb-12 text-center">
          <Badge variant="secondary" className="mb-4">
            Precios
          </Badge>
          <h2 className="text-3xl font-bold text-foreground md:text-4xl">
            Elige el plan perfecto para ti
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-muted-foreground">
            Sin contratos. Sin compromisos. Cancela cuando quieras.
          </p>

          <div className="mt-8 flex items-center justify-center gap-3">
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
                {currencies.map((c) => (
                  <DropdownMenuItem
                    key={c.code}
                    onClick={() => setCurrency(c.code)}
                    className="gap-2 rounded-lg"
                  >
                    <Check
                      className={`h-4 w-4 ${currency.code === c.code ? "opacity-100" : "opacity-0"}`}
                    />
                    {c.flag} {c.country}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="mt-4 rounded-2xl border border-border/60 bg-background/70 p-4 text-sm">
            <p className="font-medium text-foreground">Tipo de cambio de referencia</p>
            <p className="mt-1 text-muted-foreground">
              Moneda base del sistema: <span className="font-medium text-foreground">USD</span>
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              {currencies
                .filter((item) => item.code !== "USD")
                .map((item) => {
                  const rate = exchangeRates[item.code]
                  return (
                    <Badge
                      key={item.code}
                      variant={item.code === currency.code ? "default" : "secondary"}
                      className="rounded-full px-3 py-1"
                    >
                      1 USD = {isLoadingRates ? "..." : `${(rate ?? 1).toFixed(4)} ${item.code}`}
                    </Badge>
                  )
                })}
            </div>
          </div>

          <div className="mt-4 flex items-center justify-center gap-4">
            <button
              onClick={() => setBillingCycle("monthly")}
              className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                billingCycle === "monthly"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Mensual
            </button>
            <button
              onClick={() => setBillingCycle("yearly")}
              className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                billingCycle === "yearly"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Anual
            </button>
          </div>
        </div>

        {isLoading && (
          <div className="py-12 text-center text-muted-foreground">
            Cargando planes...
          </div>
        )}

        {!isLoading && (
          <div className="grid gap-8 pt-4 md:grid-cols-3">
            {plans.map((plan, index) => {
              const Icon = getPlanIcon(plan.nombre)
              const isPopular = plan.maxPerfiles >= 3
              const symbol = getCurrencySymbol(plan.codigoMoneda)
              const price = getDisplayPrice(plan)

              return (
                <motion.div
                  key={plan.id}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: index * 0.1 }}
                  className="relative"
                >
                  {isPopular && (
                    <div className="absolute -top-4 left-1/2 z-10 -translate-x-1/2">
                      <Badge className="bg-primary text-primary-foreground shadow-md">
                        Mas Popular
                      </Badge>
                    </div>
                  )}

                  <Card
                    className={`relative h-full overflow-visible border transition-all hover:-translate-y-1 hover:shadow-xl ${
                      isPopular
                        ? "border-primary shadow-lg shadow-primary/20"
                        : "border-border hover:shadow-primary/10"
                    }`}
                  >
                    <CardHeader className="text-center">
                      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-primary/10">
                        <Icon className="h-7 w-7 text-primary" />
                      </div>
                      <CardTitle className="text-xl">{plan.nombre}</CardTitle>
                      <CardDescription>{plan.descripcion}</CardDescription>
                    </CardHeader>

                    <CardContent className="text-center">
                      <div className="mb-6">
                        <span className="text-4xl font-bold text-foreground">
                          {symbol}{price.toFixed(2)}
                        </span>
                        <span className="text-muted-foreground">
                          /{billingCycle === "yearly" ? "ano" : "mes"}
                        </span>
                        {billingCycle === "yearly" && (
                          <p className="mt-1 text-sm text-muted-foreground">
                            ({symbol}{(price / 12).toFixed(2)}/mes)
                          </p>
                        )}
                      </div>

                      <ul className="space-y-3 text-left">
                        <li className="flex items-start gap-2 text-sm">
                          <Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-primary" />
                          <span className="text-foreground">
                            Hasta {plan.maxPerfiles} perfil{plan.maxPerfiles === 1 ? "" : "es"} simultáneo{plan.maxPerfiles === 1 ? "" : "s"}
                          </span>
                        </li>
                        <li className="flex items-start gap-2 text-sm">
                          <Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-primary" />
                          <span className="text-foreground">Calidad {plan.calidadVideo}</span>
                        </li>
                        <li className="flex items-start gap-2 text-sm">
                          <Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-primary" />
                          <span className="text-foreground">Acceso a todo el catálogo</span>
                        </li>
                      </ul>
                    </CardContent>

                    <CardFooter>
                      <Button
                        className="w-full"
                        variant={isPopular ? "default" : "outline"}
                        size="lg"
                        asChild
                      >
                        <Link to="/registro">Elegir Plan</Link>
                      </Button>
                    </CardFooter>
                  </Card>
                </motion.div>
              )
            })}
          </div>
        )}
      </div>
    </section>
  )
}
