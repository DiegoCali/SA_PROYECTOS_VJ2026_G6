import { useNavigate } from "react-router-dom"
import { Crown } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { useAuth } from "@/contexts/AuthContext"

const planLabels: Record<string, string> = {
  basico: "Basico",
  estandar: "Estandar",
  premium: "Premium",
}

export default function SubscriptionTab() {
  const { user } = useAuth()
  const navigate = useNavigate()

  return (
    <Card>
      <CardHeader>
        <CardTitle>Plan actual</CardTitle>
        <CardDescription>
          Administra tu suscripcion a Quetxal TV
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center gap-4 rounded-lg border border-primary/20 bg-primary/5 p-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/20">
            <Crown className="h-7 w-7 text-primary" />
          </div>
          <div className="flex-1">
            <p className="text-lg font-semibold text-foreground">
              Plan {planLabels[user?.plan ?? "basico"]}
            </p>
            <p className="text-sm text-muted-foreground">
              Miembro desde{" "}
              {user?.createdAt
                ? new Date(user.createdAt).toLocaleDateString("es-GT")
                : ""}
            </p>
          </div>
          <Badge className="bg-primary text-primary-foreground">Activo</Badge>
        </div>

        <Separator />

        <div className="flex gap-3">
          <Button
            variant="outline"
            className="flex-1"
            onClick={() => navigate("/elegir-plan?source=cuenta")}
          >
            Cambiar plan
          </Button>
          <Button
            variant="outline"
            className="flex-1 text-red-500 hover:text-red-600"
            onClick={() => {
              alert("Suscripcion cancelada (simulado)")
            }}
          >
            Cancelar suscripcion
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
