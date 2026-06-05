import { Truck, ShieldCheck, RotateCcw, Headphones } from "lucide-react"

const FEATURES = [
  {
    icon: Truck,
    title: "Envío Gratis",
    description: "En compras mayores a Q200",
  },
  {
    icon: ShieldCheck,
    title: "Pago Seguro",
    description: "Tus datos están protegidos",
  },
  {
    icon: RotateCcw,
    title: "Devoluciones",
    description: "30 días para devoluciones",
  },
  {
    icon: Headphones,
    title: "Soporte 24/7",
    description: "Estamos para ayudarte",
  },
]

export default function PromoBanner() {
  return (
    <section className="bg-primary/5 py-12">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
          {FEATURES.map((feature, index) => {
            const Icon = feature.icon
            return (
              <div
                key={index}
                className="flex flex-col items-center gap-3 text-center"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                  <Icon className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-foreground">
                    {feature.title}
                  </h3>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {feature.description}
                  </p>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
