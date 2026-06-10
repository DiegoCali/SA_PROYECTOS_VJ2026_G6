import { Separator } from "@/components/ui/separator"
import { Mail, MapPin, Phone, Share2, Camera, Send, Play } from "lucide-react"
import { Link } from "react-router-dom"

export default function Footer() {
  return (
    <footer className="border-t border-border bg-card">
      <div className="mx-auto max-w-7xl px-4 py-12 md:px-6">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          {/* Brand */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-accent">
                <Play className="h-4 w-4 fill-primary-foreground text-primary-foreground" />
              </div>
              <span className="text-xl font-bold text-foreground">
                Quetxal<span className="text-primary">TV</span>
              </span>
            </div>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Tu plataforma de streaming favorita. Peliculas, series y
              documentales con el mejor contenido latinoamericano y mundial.
            </p>
            <div className="flex gap-3">
              <a
                href="#"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-muted transition-colors hover:bg-primary/10 hover:text-primary"
              >
                <Share2 className="h-4 w-4" />
              </a>
              <a
                href="#"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-muted transition-colors hover:bg-primary/10 hover:text-primary"
              >
                <Camera className="h-4 w-4" />
              </a>
              <a
                href="#"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-muted transition-colors hover:bg-primary/10 hover:text-primary"
              >
                <Send className="h-4 w-4" />
              </a>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="mb-4 font-semibold text-foreground">Explorar</h4>
            <ul className="space-y-2">
              {[
                { label: "Estrenos", to: "/peliculas?filter=estrenos" },
                { label: "Peliculas", to: "/peliculas" },
                { label: "Series", to: "/series" },
                { label: "Generos", to: "/peliculas" },
              ].map((link) => (
                <li key={link.label}>
                  <Link
                    to={link.to}
                    className="text-sm text-muted-foreground transition-colors hover:text-primary"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Help */}
          <div>
            <h4 className="mb-4 font-semibold text-foreground">Ayuda</h4>
            <ul className="space-y-2">
              {[
                "Centro de Ayuda",
                "Dispositivos Compatibles",
                "Cancelar Suscripcion",
                "Preguntas Frecuentes",
                "Terminos y Condiciones",
              ].map((link) => (
                <li key={link}>
                  <a
                    href="#"
                    className="text-sm text-muted-foreground transition-colors hover:text-primary"
                  >
                    {link}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h4 className="mb-4 font-semibold text-foreground">Contacto</h4>
            <ul className="space-y-3">
              <li className="flex items-center gap-2 text-sm text-muted-foreground">
                <MapPin className="h-4 w-4 flex-shrink-0 text-primary" />
                Ciudad de Guatemala, Guatemala
              </li>
              <li className="flex items-center gap-2 text-sm text-muted-foreground">
                <Phone className="h-4 w-4 flex-shrink-0 text-primary" />
                +502 1234-5678
              </li>
              <li className="flex items-center gap-2 text-sm text-muted-foreground">
                <Mail className="h-4 w-4 flex-shrink-0 text-primary" />
                soporte@quetxaltv.com
              </li>
            </ul>
          </div>
        </div>

        <Separator className="my-8" />

        <div className="flex flex-col items-center justify-between gap-4 text-sm text-muted-foreground md:flex-row">
          <p>2026 Quetxal TV. Todos los derechos reservados.</p>
          <div className="flex gap-4">
            <a href="#" className="transition-colors hover:text-primary">
              Privacidad
            </a>
            <a href="#" className="transition-colors hover:text-primary">
              Terminos
            </a>
            <a href="#" className="transition-colors hover:text-primary">
              Cookies
            </a>
          </div>
        </div>
      </div>
    </footer>
  )
}
