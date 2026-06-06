export default function LandingFooter() {
  return (
    <footer className="border-t border-border bg-muted/30 py-12">
      <div className="mx-auto max-w-6xl px-4 text-center text-sm text-muted-foreground md:px-6">
        <p className="mb-4">Preguntas? Llama al +502 1234-5678</p>
        <div className="mb-8 grid grid-cols-2 gap-4 md:grid-cols-4">
          {[
            "Preguntas Frecuentes",
            "Centro de Ayuda",
            "Terminos y Condiciones",
            "Privacidad",
            "Dispositivos Compatibles",
            "Formas de Pago",
            "Cancelar Suscripcion",
            "Contacto",
          ].map((link) => (
            <a
              key={link}
              href="#"
              className="text-muted-foreground underline transition-colors hover:text-foreground"
            >
              {link}
            </a>
          ))}
        </div>
        <p>2026 Quetxal TV. Todos los derechos reservados.</p>
      </div>
    </footer>
  )
}
