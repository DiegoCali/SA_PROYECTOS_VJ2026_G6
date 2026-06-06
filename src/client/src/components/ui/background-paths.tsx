import { motion } from "framer-motion"
import { Button } from "@/components/ui/button"
import { Link } from "react-router-dom"
import { ChevronDown } from "lucide-react"

interface BackgroundPathsProps {
  title?: string
  subtitle?: string
  ctaText?: string
  ctaLink?: string
}

export function BackgroundPaths({
  title = "Peliculas y series sin limites",
  subtitle = "Disfruta donde quieras. Cancela cuando quieras.",
  ctaText = "Comenzar",
  ctaLink = "/registro",
}: BackgroundPathsProps) {
  return (
    <div className="relative flex min-h-[600px] items-center justify-center overflow-hidden bg-gradient-to-br from-primary/5 via-background to-accent/10">
      {/* Animated Background Paths */}
      <svg
        className="absolute inset-0 h-full w-full"
        viewBox="0 0 1200 600"
        preserveAspectRatio="xMidYMid slice"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <filter id="blur">
            <feGaussianBlur in="SourceGraphic" stdDeviation="2" />
          </filter>
        </defs>

        {/* Path 1 - Primary */}
        <motion.path
          d="M0,300 Q300,100 600,300 T1200,300"
          stroke="var(--primary)"
          strokeWidth="2"
          fill="none"
          opacity="0.3"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{
            duration: 3,
            ease: "easeInOut",
            repeat: Infinity,
            repeatType: "reverse",
          }}
        />

        {/* Path 2 - Accent */}
        <motion.path
          d="M0,200 Q300,400 600,200 T1200,200"
          stroke="var(--accent)"
          strokeWidth="2"
          fill="none"
          opacity="0.3"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{
            duration: 4,
            ease: "easeInOut",
            repeat: Infinity,
            repeatType: "reverse",
            delay: 0.5,
          }}
        />

        {/* Path 3 - Primary lighter */}
        <motion.path
          d="M0,400 Q300,200 600,400 T1200,400"
          stroke="var(--primary)"
          strokeWidth="2"
          fill="none"
          opacity="0.2"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{
            duration: 3.5,
            ease: "easeInOut",
            repeat: Infinity,
            repeatType: "reverse",
            delay: 1,
          }}
        />

        {/* Decorative Circles */}
        <motion.circle
          cx="150"
          cy="150"
          r="80"
          fill="var(--primary)"
          opacity="0.08"
          animate={{ r: [80, 100, 80] }}
          transition={{ duration: 4, repeat: Infinity }}
        />
        <motion.circle
          cx="1050"
          cy="450"
          r="120"
          fill="var(--accent)"
          opacity="0.1"
          animate={{ r: [120, 140, 120] }}
          transition={{ duration: 5, repeat: Infinity }}
        />
      </svg>

      {/* Content */}
      <motion.div
        className="relative z-10 max-w-3xl px-4 text-center"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8 }}
      >
        <motion.h1
          className="mb-6 text-4xl font-bold tracking-tight text-foreground md:text-6xl lg:text-7xl"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.1 }}
        >
          {title}
        </motion.h1>

        <motion.p
          className="mb-4 text-lg text-muted-foreground md:text-xl"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.2 }}
        >
          {subtitle}
        </motion.p>

        <motion.p
          className="mb-8 text-base text-muted-foreground"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.25 }}
        >
          Listo para ver? Crea tu cuenta ahora.
        </motion.p>

        {/* CTA */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.3 }}
        >
          <Button size="lg" className="px-8 text-lg" asChild>
            <Link to={ctaLink}>
              {ctaText}
              <ChevronDown className="ml-2 h-5 w-5" />
            </Link>
          </Button>
        </motion.div>
      </motion.div>
    </div>
  )
}
