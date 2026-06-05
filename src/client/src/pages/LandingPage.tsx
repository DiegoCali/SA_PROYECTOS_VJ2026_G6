import { BackgroundPaths } from "@/components/ui/background-paths"
import LandingNavbar from "./landing/LandingNavbar"
import FeaturesSection from "./landing/FeaturesSection"
import PricingSection from "./landing/PricingSection"
import FAQSection from "./landing/FAQSection"
import LandingFooter from "./landing/LandingFooter"

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <LandingNavbar />
      <section className="pt-16">
        <BackgroundPaths
          title="Peliculas y series sin limites"
          subtitle="Disfruta donde quieras. Cancela cuando quieras."
          ctaText="Comenzar"
          ctaLink="/registro"
        />
      </section>
      <FeaturesSection />
      <PricingSection />
      <FAQSection />
      <LandingFooter />
    </div>
  )
}
