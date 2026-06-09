import { useState, useRef, useEffect, useCallback } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import {
  Play,
  CreditCard,
  Lock,
  CheckCircle,
  ChevronLeft,
  Loader2,
} from "lucide-react"
import { motion, AnimatePresence } from "framer-motion"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { useAuth } from "@/contexts/AuthContext"
import { getPlans, getSubscriptionStatus, paySubscription, type SubscriptionPlan } from "@/api/subscription.api"
import { useCurrency } from "@/contexts/CurrencyContext"
import { CURRENCIES } from "@/data/currencies"

// ─── Card helpers ────────────────────────────────────────────────────────────

type CardNetwork = "visa" | "mastercard" | "amex" | null

function detectNetwork(digits: string): CardNetwork {
  if (!digits) return null
  const n = parseInt(digits.slice(0, 4), 10)
  if (digits[0] === "4") return "visa"
  if ((n >= 51 && n <= 55) || (n >= 2221 && n <= 2720)) return "mastercard"
  if (digits[0] === "3" && (digits[1] === "4" || digits[1] === "7"))
    return "amex"
  return null
}

const networkLabel: Record<NonNullable<CardNetwork>, string> = {
  visa: "VISA",
  mastercard: "MC",
  amex: "AMEX",
}

function getCurrencySymbol(code: string) {
  return CURRENCIES.find((currency) => currency.code === code)?.symbol ?? code
}

function formatCardNumber(value: string, network: CardNetwork): string {
  const digits = value.replace(/\D/g, "").slice(0, network === "amex" ? 15 : 16)
  if (network === "amex") {
    return digits
      .replace(/^(\d{4})(\d{0,6})/, "$1 $2")
      .replace(/^(\d{4} \d{6})(\d{0,5})/, "$1 $2")
      .trim()
  }
  return digits.replace(/(.{4})/g, "$1 ").trim()
}

function formatExpiry(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 4)
  if (digits.length >= 3) return digits.slice(0, 2) + "/" + digits.slice(2)
  return digits
}

// ─── Validation ──────────────────────────────────────────────────────────────

function validate(
  cardHolder: string,
  cardNumber: string,
  expiry: string,
  cvv: string,
  network: CardNetwork
): Record<string, string> {
  const e: Record<string, string> = {}

  if (!cardHolder.trim()) e.cardHolder = "Nombre requerido"

  const digits = cardNumber.replace(/\s/g, "")
  const expectedLen = network === "amex" ? 15 : 16
  if (digits.length !== expectedLen)
    e.cardNumber = `Ingresa ${expectedLen} digitos`

  const parts = expiry.split("/")
  if (parts.length !== 2 || parts[0].length !== 2 || parts[1].length !== 2) {
    e.expiry = "Formato MM/AA"
  } else {
    const month = parseInt(parts[0], 10)
    const year = 2000 + parseInt(parts[1], 10)
    const now = new Date()
    if (month < 1 || month > 12) {
      e.expiry = "Mes invalido"
    } else if (
      year < now.getFullYear() ||
      (year === now.getFullYear() && month < now.getMonth() + 1)
    ) {
      e.expiry = "Tarjeta vencida"
    }
  }

  const cvvLen = network === "amex" ? 4 : 3
  if (cvv.length < cvvLen) e.cvv = `CVV de ${cvvLen} digitos`

  return e
}

// ─── Component ───────────────────────────────────────────────────────────────

type Step = "form" | "processing" | "success"

const stepVariants = {
  initial: { opacity: 0, y: 18 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.28 } },
  exit: { opacity: 0, y: -10, transition: { duration: 0.15 } },
}

export default function PaymentPage() {
  const { updatePlan } = useAuth()
  const { currency } = useCurrency()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const planId = searchParams.get("plan") ?? ""
  const source = searchParams.get("source") ?? "registro"
  const currencyCode = searchParams.get("currency") ?? currency.code

  const [step, setStep] = useState<Step>("form")
  const [cardHolder, setCardHolder] = useState("")
  const [cardNumber, setCardNumber] = useState("")
  const [expiry, setExpiry] = useState("")
  const [cvv, setCvv] = useState("")
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [submitError, setSubmitError] = useState("")
  const [countdown, setCountdown] = useState(3)
  const [plan, setPlan] = useState<SubscriptionPlan | null>(null)
  const [isLoadingPlan, setIsLoadingPlan] = useState(true)

  const expiryRef = useRef<HTMLInputElement>(null)
  const cvvRef = useRef<HTMLInputElement>(null)

  const network = detectNetwork(cardNumber.replace(/\s/g, ""))

  useEffect(() => {
    let cancelled = false

    async function loadPlan() {
      setIsLoadingPlan(true)
      setSubmitError("")

      try {
        const response = await getPlans(currencyCode)
        if (cancelled) return

        const selected = response.plans.find((candidatePlan) => candidatePlan.id === planId) ?? null
        setPlan(selected)
      } catch (loadError) {
        if (cancelled) return
        setPlan(null)
        setSubmitError(
          loadError instanceof Error ? loadError.message : "No se pudo cargar el plan"
        )
      } finally {
        if (!cancelled) {
          setIsLoadingPlan(false)
        }
      }
    }

    void loadPlan()

    return () => {
      cancelled = true
    }
  }, [currencyCode, planId])

  const clearError = useCallback((field: string) => {
    setErrors((prev) => {
      if (!prev[field]) return prev
      const next = { ...prev }
      delete next[field]
      return next
    })
  }, [])

  const handleContinue = useCallback(() => {
    navigate(source === "cuenta" ? "/cuenta" : "/seleccionar-perfil")
  }, [navigate, source])

  // Auto-redirect countdown on success
  useEffect(() => {
    if (step !== "success") return
    const interval = setInterval(() => setCountdown((c) => c - 1), 1000)
    const timeout = setTimeout(handleContinue, 3000)
    return () => {
      clearInterval(interval)
      clearTimeout(timeout)
    }
  }, [step, handleContinue])

  const handleCardNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    clearError("cardNumber")
    const formatted = formatCardNumber(e.target.value, network)
    setCardNumber(formatted)
    const digits = formatted.replace(/\s/g, "")
    const maxLen = network === "amex" ? 15 : 16
    if (digits.length === maxLen) expiryRef.current?.focus()
  }

  const handleExpiryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    clearError("expiry")
    const formatted = formatExpiry(e.target.value)
    setExpiry(formatted)
    if (formatted.length === 5) cvvRef.current?.focus()
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitError("")

    if (!plan) {
      setSubmitError("No se encontro el plan seleccionado")
      return
    }

    const errs = validate(cardHolder, cardNumber, expiry, cvv, network)
    if (Object.keys(errs).length > 0) {
      setErrors(errs)
      return
    }
    setErrors({})
    setStep("processing")

    try {
      const [expiryMonth, expiryYear] = expiry.split("/")
      await paySubscription({
        plan_id: plan.id,
        currency: plan.codigoMoneda,
        card_number: cardNumber.replace(/\s/g, ""),
        card_holder: cardHolder.trim(),
        expiry_month: expiryMonth,
        expiry_year: `20${expiryYear}`,
      })
      const status = await getSubscriptionStatus()
      updatePlan(plan.nombre, status.maxProfiles)
      setStep("success")
    } catch (paymentError) {
      setStep("form")
      setSubmitError(
        paymentError instanceof Error ? paymentError.message : "No se pudo procesar el pago"
      )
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
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Lock className="h-3.5 w-3.5" />
            Pago seguro simulado
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-12 md:px-6">
        {submitError && step === "form" && (
          <div className="mb-6 rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-500">
            {submitError}
          </div>
        )}

        {isLoadingPlan && (
          <div className="py-16 text-center text-muted-foreground">
            Cargando datos del plan...
          </div>
        )}

        {!isLoadingPlan && !plan && (
          <div className="py-16 text-center text-muted-foreground">
            No se encontro el plan solicitado.
          </div>
        )}

        {!isLoadingPlan && plan && (
        <AnimatePresence mode="wait">
          {step === "form" && (
            <motion.div
              key="form"
              variants={stepVariants}
              initial="initial"
              animate="animate"
              exit="exit"
            >
              <div className="grid gap-8 md:grid-cols-5">
                {/* Payment form */}
                <div className="md:col-span-3">
                  <div className="mb-6">
                    <Link
                      to={`/elegir-plan?source=${source}`}
                      className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
                    >
                      <ChevronLeft className="h-4 w-4" />
                      Cambiar plan
                    </Link>
                  </div>

                  <h1 className="mb-6 text-2xl font-bold text-foreground">
                    Datos de pago
                  </h1>

                  <form
                    onSubmit={handleSubmit}
                    className="space-y-4"
                    noValidate
                  >
                    {/* Card holder */}
                    <div className="space-y-1.5">
                      <label
                        htmlFor="cardHolder"
                        className="text-sm font-medium text-foreground"
                      >
                        Nombre del titular
                      </label>
                      <Input
                        id="cardHolder"
                        autoComplete="cc-name"
                        placeholder="Como aparece en la tarjeta"
                        value={cardHolder}
                        onChange={(e) => {
                          clearError("cardHolder")
                          setCardHolder(e.target.value)
                        }}
                        aria-describedby={
                          errors.cardHolder ? "cardHolder-error" : undefined
                        }
                        className={cn(errors.cardHolder && "border-red-500")}
                      />
                      {errors.cardHolder && (
                        <p
                          id="cardHolder-error"
                          className="text-xs text-red-500"
                        >
                          {errors.cardHolder}
                        </p>
                      )}
                    </div>

                    {/* Card number */}
                    <div className="space-y-1.5">
                      <label
                        htmlFor="cardNumber"
                        className="text-sm font-medium text-foreground"
                      >
                        Numero de tarjeta
                      </label>
                      <div className="relative">
                        <CreditCard className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          id="cardNumber"
                          autoComplete="cc-number"
                          placeholder="0000 0000 0000 0000"
                          value={cardNumber}
                          onChange={handleCardNumberChange}
                          inputMode="numeric"
                          aria-describedby={
                            errors.cardNumber ? "cardNumber-error" : undefined
                          }
                          className={cn(
                            "pr-16 pl-10 font-mono tracking-wider",
                            errors.cardNumber && "border-red-500"
                          )}
                        />
                        {network && (
                          <span className="absolute top-1/2 right-3 -translate-y-1/2 rounded bg-muted px-1.5 py-0.5 text-[10px] font-bold text-muted-foreground">
                            {networkLabel[network]}
                          </span>
                        )}
                      </div>
                      {errors.cardNumber && (
                        <p
                          id="cardNumber-error"
                          className="text-xs text-red-500"
                        >
                          {errors.cardNumber}
                        </p>
                      )}
                    </div>

                    {/* Expiry + CVV */}
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label
                          htmlFor="expiry"
                          className="text-sm font-medium text-foreground"
                        >
                          Vencimiento
                        </label>
                        <Input
                          id="expiry"
                          ref={expiryRef}
                          autoComplete="cc-exp"
                          placeholder="MM/AA"
                          value={expiry}
                          onChange={handleExpiryChange}
                          inputMode="numeric"
                          maxLength={5}
                          aria-describedby={
                            errors.expiry ? "expiry-error" : undefined
                          }
                          className={cn(
                            "font-mono",
                            errors.expiry && "border-red-500"
                          )}
                        />
                        {errors.expiry && (
                          <p id="expiry-error" className="text-xs text-red-500">
                            {errors.expiry}
                          </p>
                        )}
                      </div>
                      <div className="space-y-1.5">
                        <label
                          htmlFor="cvv"
                          className="text-sm font-medium text-foreground"
                        >
                          CVV
                        </label>
                        <Input
                          id="cvv"
                          ref={cvvRef}
                          autoComplete="cc-csc"
                          placeholder={network === "amex" ? "0000" : "000"}
                          value={cvv}
                          onChange={(e) => {
                            clearError("cvv")
                            setCvv(
                              e.target.value
                                .replace(/\D/g, "")
                                .slice(0, network === "amex" ? 4 : 3)
                            )
                          }}
                          inputMode="numeric"
                          maxLength={network === "amex" ? 4 : 3}
                          aria-describedby={
                            errors.cvv ? "cvv-error" : undefined
                          }
                          className={cn(
                            "font-mono",
                            errors.cvv && "border-red-500"
                          )}
                        />
                        {errors.cvv && (
                          <p id="cvv-error" className="text-xs text-red-500">
                            {errors.cvv}
                          </p>
                        )}
                      </div>
                    </div>

                    <Button
                      type="submit"
                      size="lg"
                      className="w-full text-base"
                    >
                      Pagar {getCurrencySymbol(plan.codigoMoneda)}
                      {plan.precioMonto.toFixed(2)}/mes
                    </Button>
                  </form>
                </div>

                {/* Order summary */}
                <div className="md:col-span-2">
                  <div className="rounded-2xl border border-border bg-card p-5">
                    <h2 className="mb-4 font-semibold text-foreground">
                      Resumen
                    </h2>
                    <div className="mb-4 flex items-center justify-between">
                      <span className="text-foreground">Plan {plan.nombre}</span>
                      <span className="font-bold text-foreground">
                        {getCurrencySymbol(plan.codigoMoneda)}
                        {plan.precioMonto.toFixed(2)}
                      </span>
                    </div>
                    <ul className="mb-4 space-y-2 border-t border-border pt-4">
                      {[
                        `Hasta ${plan.maxPerfiles} perfil${plan.maxPerfiles === 1 ? "" : "es"}`,
                        `Calidad ${plan.calidadVideo}`,
                        plan.descripcion,
                      ].map((feature) => (
                        <li
                          key={feature}
                          className="flex items-center gap-2 text-sm text-muted-foreground"
                        >
                          <CheckCircle className="h-4 w-4 flex-shrink-0 text-primary" />
                          {feature}
                        </li>
                      ))}
                    </ul>
                    <div className="flex items-center justify-between border-t border-border pt-4 text-sm font-semibold">
                      <span>Total mensual</span>
                      <span className="text-lg text-foreground">
                        {getCurrencySymbol(plan.codigoMoneda)}
                        {plan.precioMonto.toFixed(2)}
                      </span>
                    </div>
                    <p className="mt-3 text-center text-xs text-muted-foreground">
                      Cancela en cualquier momento
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {step === "processing" && (
            <motion.div
              key="processing"
              variants={stepVariants}
              initial="initial"
              animate="animate"
              exit="exit"
            >
              <div className="flex flex-col items-center justify-center py-24 text-center">
                <Loader2 className="mb-6 h-14 w-14 animate-spin text-primary" />
                <h2 className="text-xl font-semibold text-foreground">
                  Procesando pago...
                </h2>
                <p className="mt-2 text-muted-foreground">
                  Por favor espera un momento
                </p>
              </div>
            </motion.div>
          )}

          {step === "success" && (
            <motion.div
              key="success"
              variants={stepVariants}
              initial="initial"
              animate="animate"
              exit="exit"
            >
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <motion.div
                  initial={{ scale: 0.5, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: "spring", stiffness: 200, damping: 15 }}
                  className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-green-500/10"
                >
                  <CheckCircle className="h-10 w-10 text-green-500" />
                </motion.div>
                <h2 className="text-2xl font-bold text-foreground">
                  ¡Pago exitoso!
                </h2>
                <p className="mt-2 text-muted-foreground">
                  Ya tienes acceso al plan{" "}
                  <span className="font-semibold text-foreground">
                    {plan.nombre}
                  </span>
                  .
                </p>
                <Button size="lg" className="mt-8" onClick={handleContinue}>
                  Continuar
                </Button>
                <p className="mt-3 text-sm text-muted-foreground">
                  Redirigiendo en {countdown}...
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        )}
      </main>
    </div>
  )
}
