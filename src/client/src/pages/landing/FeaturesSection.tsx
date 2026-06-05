import { Download, Users, Smartphone, MonitorPlay } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { motion } from "framer-motion"

const features = [
  {
    icon: MonitorPlay,
    title: "Disfruta en tu TV",
    description:
      "Ve en Smart TV, PlayStation, Xbox, Chromecast, Apple TV y muchos mas dispositivos.",
  },
  {
    icon: Download,
    title: "Descarga para ver offline",
    description:
      "Guarda tu contenido favorito y ve sin conexion a internet cuando quieras.",
  },
  {
    icon: Smartphone,
    title: "Disfruta donde quieras",
    description:
      "Peliculas y series en tu celular, tablet, laptop y TV sin costo adicional.",
  },
  {
    icon: Users,
    title: "Perfiles para todos",
    description:
      "Hasta 5 perfiles por cuenta. Los ninos disfrutan sus series favoritas en un espacio seguro.",
  },
]

export default function FeaturesSection() {
  return (
    <section className="border-t border-border bg-background py-16 md:py-24">
      <div className="mx-auto max-w-6xl px-4 md:px-6">
        <div className="mb-12 text-center">
          <Badge variant="secondary" className="mb-4">
            Ventajas
          </Badge>
          <h2 className="text-3xl font-bold text-foreground md:text-4xl">
            Por que elegir Quetxal TV?
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-muted-foreground">
            Todo lo que necesitas para disfrutar del mejor entretenimiento
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((feature, idx) => (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: idx * 0.1 }}
            >
              <Card className="h-full border-border bg-card transition-all hover:-translate-y-1 hover:shadow-lg hover:shadow-primary/5">
                <CardHeader className="pb-3">
                  <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
                    <feature.icon className="h-6 w-6 text-primary" />
                  </div>
                  <CardTitle className="text-lg">{feature.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-sm leading-relaxed">
                    {feature.description}
                  </CardDescription>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}
