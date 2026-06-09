import { useState } from "react"
import { Link } from "react-router-dom"
import { User, Mail, Crown, ChevronLeft } from "lucide-react"
import { Button } from "@/components/ui/button"
import ProfilesTab from "./account/ProfilesTab"
import CredentialsTab from "./account/CredentialsTab"
import SubscriptionTab from "./account/SubscriptionTab"

type Tab = "perfil" | "cuenta" | "suscripcion"

const tabs: { id: Tab; label: string; icon: React.ElementType }[] = [
  { id: "perfil", label: "Perfiles", icon: User },
  { id: "cuenta", label: "Credenciales", icon: Mail },
  { id: "suscripcion", label: "Suscripcion", icon: Crown },
]

export default function AccountPage() {
  const [activeTab, setActiveTab] = useState<Tab>("perfil")

  return (
    <div className="min-h-screen pt-20 pb-12">
      <div className="mx-auto max-w-4xl px-4 md:px-6">
        <div className="mb-6 flex items-center gap-3">
          <Button variant="ghost" size="sm" asChild>
            <Link to="/catalogo" className="gap-2">
              <ChevronLeft className="h-4 w-4" />
              Volver
            </Link>
          </Button>
          <h1 className="text-2xl font-bold text-foreground md:text-3xl">
            Mi Cuenta
          </h1>
        </div>

        <div className="mb-6 flex gap-2 overflow-x-auto">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium whitespace-nowrap transition-colors ${
                activeTab === tab.id
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <tab.icon className="h-4 w-4" />
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === "perfil" && <ProfilesTab />}
        {activeTab === "cuenta" && <CredentialsTab />}
        {activeTab === "suscripcion" && <SubscriptionTab />}
      </div>
    </div>
  )
}
