import { useEffect, useState } from "react"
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
import {
  cancelSubscription,
  getSubscriptionDetail,
  toEpochMillis,
  type SubscriptionDetailResponse,
} from "@/api/subscription.api"

export default function SubscriptionTab() {
  const navigate = useNavigate()
  const [detail, setDetail] = useState<SubscriptionDetailResponse | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [message, setMessage] = useState("")

  useEffect(() => {
    let cancelled = false

    async function loadDetail() {
      setIsLoading(true)
      setMessage("")

      try {
        const response = await getSubscriptionDetail()
        if (!cancelled) {
          setDetail(response)
        }
      } catch (error) {
        if (!cancelled) {
          setDetail(null)
          setMessage(
            error instanceof Error ? error.message : "No se pudo cargar la suscripcion"
          )
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false)
        }
      }
    }

    void loadDetail()

    return () => {
      cancelled = true
    }
  }, [])

  const handleCancel = async () => {
    try {
      const response = await cancelSubscription()
      setDetail((currentDetail) =>
        currentDetail
          ? {
              ...currentDetail,
              active: false,
              estado: response.message || "cancelada",
            }
          : currentDetail
      )
      setMessage(response.message || "Suscripcion cancelada")
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No se pudo cancelar la suscripcion")
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Plan actual</CardTitle>
        <CardDescription>
          Administra tu suscripcion a Quetxal TV
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {message && (
          <div className="rounded-lg border border-primary/20 bg-primary/10 p-3 text-sm text-primary">
            {message}
          </div>
        )}

        {isLoading ? (
          <div className="py-6 text-center text-muted-foreground">
            Cargando suscripcion...
          </div>
        ) : detail ? (
        <>
          <div className="flex items-center gap-4 rounded-lg border border-primary/20 bg-primary/5 p-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/20">
              <Crown className="h-7 w-7 text-primary" />
            </div>
            <div className="flex-1">
              <p className="text-lg font-semibold text-foreground">
                Plan {detail.planNombre}
              </p>
              <p className="text-sm text-muted-foreground">
                Miembro desde{" "}
                {toEpochMillis(detail.iniciadoEn)
                  ? new Date(toEpochMillis(detail.iniciadoEn)).toLocaleDateString("es-GT")
                  : ""}
              </p>
            </div>
            <Badge className="bg-primary text-primary-foreground">
              {detail.active ? "Activo" : detail.estado}
            </Badge>
          </div>

          {detail.planPendienteNombre && (
            <div className="rounded-lg border border-yellow-500/30 bg-yellow-500/10 p-3 text-sm text-yellow-700 dark:text-yellow-400">
              Tu plan cambiará a <span className="font-semibold">{detail.planPendienteNombre}</span> al inicio del siguiente ciclo
              {toEpochMillis(detail.proximoCobroEn)
                ? ` (${new Date(toEpochMillis(detail.proximoCobroEn)).toLocaleDateString("es-GT")})`
                : ""}.
            </div>
          )}
        </>
        ) : (
          <div className="py-6 text-center text-muted-foreground">
            No hay una suscripcion activa para esta cuenta.
          </div>
        )}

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
            onClick={handleCancel}
            disabled={!detail?.active}
          >
            Cancelar suscripcion
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
