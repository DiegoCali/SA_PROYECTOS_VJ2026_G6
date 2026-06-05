import { useState } from "react"
import { Link } from "react-router-dom"
import { ChevronDown, ChevronUp } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"

const faqs = [
  {
    question: "Que es Quetxal TV?",
    answer:
      "Quetxal TV es un servicio de streaming que ofrece una amplia variedad de peliculas, series y documentales. Disfruta de contenido latinoamericano y mundial en la calidad que prefieras, desde cualquier dispositivo y en cualquier momento.",
  },
  {
    question: "Cuanto cuesta Quetxal TV?",
    answer:
      "Ofrecemos tres planes: Basico (Q49/mes), Estandar (Q79/mes) y Premium (Q129/mes). Puedes elegir el plan que mejor se adapte a tus necesidades y cambiarlo cuando quieras. Tambien aceptamos pagos anuales con 2 meses de descuento.",
  },
  {
    question: "Donde puedo ver Quetxal TV?",
    answer:
      "Disponible en Smart TV, computadoras, tablets y celulares. Puedes ver contenido en hasta 4 dispositivos simultaneamente dependiendo de tu plan. Descarga nuestra app o accede desde tu navegador.",
  },
  {
    question: "Como cancelo mi suscripcion?",
    answer:
      "Puedes cancelar tu suscripcion en cualquier momento desde tu panel de cuenta. No hay contratos ni permanencia minima. Tu acceso continuara hasta el final del periodo de facturacion actual.",
  },
  {
    question: "Que contenido puedo ver?",
    answer:
      "Tenemos un catalogo extenso de peliculas, series originales, documentales y contenido exclusivo. Nuestro catalogo se actualiza constantemente con nuevos estrenos y contenido local e internacional.",
  },
]

export default function FAQSection() {
  const [openFaq, setOpenFaq] = useState<number | null>(null)

  return (
    <section className="border-t border-border bg-background py-16 md:py-24">
      <div className="mx-auto max-w-4xl px-4 md:px-6">
        <div className="mb-12 text-center">
          <Badge variant="secondary" className="mb-4">
            Soporte
          </Badge>
          <h2 className="text-3xl font-bold text-foreground md:text-4xl">
            Preguntas Frecuentes
          </h2>
        </div>

        <div className="space-y-3">
          {faqs.map((faq, idx) => (
            <Card key={idx} className="overflow-hidden border-border bg-card">
              <button
                onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                className="flex w-full items-center justify-between px-6 py-4 text-left text-base font-medium text-foreground transition-colors hover:bg-muted/50"
              >
                {faq.question}
                {openFaq === idx ? (
                  <ChevronUp className="h-5 w-5 flex-shrink-0 text-muted-foreground" />
                ) : (
                  <ChevronDown className="h-5 w-5 flex-shrink-0 text-muted-foreground" />
                )}
              </button>
              {openFaq === idx && (
                <div className="border-t border-border px-6 py-4 text-muted-foreground">
                  {faq.answer}
                </div>
              )}
            </Card>
          ))}
        </div>

        <div className="mt-12 text-center">
          <p className="mb-4 text-muted-foreground">
            Listo para disfrutar del mejor contenido?
          </p>
          <Button size="lg" className="text-lg" asChild>
            <Link to="/registro">
              Comenzar ahora
              <ChevronDown className="ml-2 h-5 w-5" />
            </Link>
          </Button>
        </div>
      </div>
    </section>
  )
}
