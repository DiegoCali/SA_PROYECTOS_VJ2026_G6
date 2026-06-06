import { useState } from "react"
import { Link } from "react-router-dom"
import { Check, X, ChevronDown, Crown, Sparkles, Tv } from "lucide-react"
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

interface Plan {
  id: string
  name: string
  price: number
  period: string
  description: string
  features: string[]
  notIncluded?: string[]
  popular?: boolean
  icon: React.ElementType
}

const plans: Plan[] = [
  {
    id: "basico",
    name: "Basico",
    price: 49,
    period: "mes",
    description: "Perfecto para empezar a disfrutar",
    icon: Tv,
    features: [
      "Acceso a todo el catalogo",
      "Calidad HD (720p)",
      "1 dispositivo simultaneo",
      "Ver en movil y tablet",
    ],
    notIncluded: ["Calidad 4K", "Descargas offline", "Contenido exclusivo"],
  },
  {
    id: "estandar",
    name: "Estandar",
    price: 79,
    period: "mes",
    description: "La mejor opcion para familias",
    icon: Sparkles,
    popular: true,
    features: [
      "Todo lo del plan Basico",
      "Calidad Full HD (1080p)",
      "2 dispositivos simultaneos",
      "Descargas offline (hasta 10)",
      "Ver en Smart TV",
    ],
    notIncluded: ["Calidad 4K", "Contenido exclusivo"],
  },
  {
    id: "premium",
    name: "Premium",
    price: 129,
    period: "mes",
    description: "La experiencia completa sin limites",
    icon: Crown,
    features: [
      "Todo lo del plan Estandar",
      "Calidad 4K Ultra HD + HDR",
      "4 dispositivos simultaneos",
      "Descargas offline ilimitadas",
      "Contenido exclusivo Premium",
      "Estrenos anticipados",
      "Sin anuncios",
    ],
  },
]

export default function PricingSection() {
  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">(
    "monthly"
  )
  const {
    currency,
    currencies,
    exchangeRates,
    isLoadingRates,
    setCurrency,
    formatPrice,
  } = useCurrency()

  const getPrice = (plan: Plan) => {
    if (billingCycle === "yearly") return Math.round(plan.price * 10)
    return plan.price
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
              Moneda base del sistema: <span className="font-medium text-foreground">GTQ</span>
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              {currencies
                .filter((item) => item.code !== "GTQ")
                .map((item) => {
                  const rate = exchangeRates[item.code]

                  return (
                    <Badge
                      key={item.code}
                      variant={item.code === currency.code ? "default" : "secondary"}
                      className="rounded-full px-3 py-1"
                    >
                      1 GTQ = {isLoadingRates ? "..." : `${(rate ?? 1).toFixed(4)} ${item.code}`}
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

        <div className="grid gap-8 pt-4 md:grid-cols-3">
          {plans.map((plan, index) => (
            <motion.div
              key={plan.id}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: index * 0.1 }}
              className="relative"
            >
              {plan.popular && (
                <div className="absolute -top-4 left-1/2 z-10 -translate-x-1/2">
                  <Badge className="bg-primary text-primary-foreground shadow-md">
                    Mas Popular
                  </Badge>
                </div>
              )}

              <Card
                className={`relative h-full overflow-visible border transition-all hover:-translate-y-1 hover:shadow-xl ${
                  plan.popular
                    ? "border-primary shadow-lg shadow-primary/20"
                    : "border-border hover:shadow-primary/10"
                }`}
              >
                <CardHeader className="text-center">
                  <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-primary/10">
                    <plan.icon className="h-7 w-7 text-primary" />
                  </div>
                  <CardTitle className="text-xl">{plan.name}</CardTitle>
                  <CardDescription>{plan.description}</CardDescription>
                </CardHeader>

                <CardContent className="text-center">
                  <div className="mb-6">
                    <span className="text-4xl font-bold text-foreground">
                      {formatPrice(getPrice(plan))}
                    </span>
                    <span className="text-muted-foreground">
                      /{billingCycle === "yearly" ? "ano" : plan.period}
                    </span>
                    {billingCycle === "yearly" && (
                      <p className="mt-1 text-sm text-muted-foreground">
                        ({formatPrice(Math.round(getPrice(plan) / 12))}/mes)
                      </p>
                    )}
                  </div>

                  <ul className="space-y-3 text-left">
                    {plan.features.map((feature) => (
                      <li
                        key={feature}
                        className="flex items-start gap-2 text-sm"
                      >
                        <Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-primary" />
                        <span className="text-foreground">{feature}</span>
                      </li>
                    ))}
                    {plan.notIncluded?.map((feature) => (
                      <li
                        key={feature}
                        className="flex items-start gap-2 text-sm"
                      >
                        <X className="mt-0.5 h-4 w-4 flex-shrink-0 text-muted-foreground/50" />
                        <span className="text-muted-foreground">{feature}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>

                <CardFooter>
                  <Button
                    className="w-full"
                    variant={plan.popular ? "default" : "outline"}
                    size="lg"
                    asChild
                  >
                    <Link to="/registro">Elegir Plan</Link>
                  </Button>
                </CardFooter>
              </Card>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}
