import { useState } from "react"
import { Mail, Lock, Eye, EyeOff, Check } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { useAuth } from "@/contexts/AuthContext"

export default function CredentialsTab() {
  const { user, updateCredentials } = useAuth()

  const [newEmail, setNewEmail] = useState(user?.email ?? "")
  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [credentialsMsg, setCredentialsMsg] = useState("")

  const handleUpdateCredentials = async () => {
    setCredentialsMsg("")
    if (!currentPassword) {
      setCredentialsMsg("Debes ingresar tu contrasena actual")
      return
    }
    if (newPassword && newPassword !== confirmPassword) {
      setCredentialsMsg("Las contrasenas no coinciden")
      return
    }
    if (newPassword && newPassword.length < 6) {
      setCredentialsMsg("La contrasena debe tener al menos 6 caracteres")
      return
    }
    const result = await updateCredentials(
      currentPassword,
      newEmail !== user?.email ? newEmail : undefined,
      newPassword || undefined
    )
    if (!result.success) {
      setCredentialsMsg(result.error ?? "Error al actualizar credenciales")
      return
    }
    setCurrentPassword("")
    setNewPassword("")
    setConfirmPassword("")
    setCredentialsMsg("Datos actualizados correctamente")
    setTimeout(() => setCredentialsMsg(""), 3000)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Credenciales de acceso</CardTitle>
        <CardDescription>Actualiza tu correo o contrasena</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {credentialsMsg && (
          <div
            className={`rounded-lg border p-3 text-sm ${
              credentialsMsg.includes("correctamente")
                ? "border-green-500/20 bg-green-500/10 text-green-600"
                : "border-red-500/20 bg-red-500/10 text-red-500"
            }`}
          >
            {credentialsMsg}
          </div>
        )}

        <div className="space-y-2">
          <label className="text-sm font-medium text-foreground">
            Contrasena actual
          </label>
          <div className="relative">
            <Lock className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type={showPassword ? "text" : "password"}
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Tu contrasena actual"
              className="pr-10 pl-10"
            />
          </div>
        </div>

        <Separator />

        <div className="space-y-2">
          <label className="text-sm font-medium text-foreground">
            Correo electronico
          </label>
          <div className="relative">
            <Mail className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium text-foreground">
            Nueva contrasena
          </label>
          <div className="relative">
            <Lock className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type={showPassword ? "text" : "password"}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Dejar vacio para no cambiar"
              className="pr-10 pl-10"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {newPassword && (
          <div className="space-y-2">
            <label className="text-sm font-medium text-foreground">
              Confirmar contrasena
            </label>
            <div className="relative">
              <Lock className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type={showPassword ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repite la contrasena"
                className="pl-10"
              />
            </div>
          </div>
        )}

        <Button onClick={handleUpdateCredentials} className="gap-2">
          <Check className="h-4 w-4" /> Guardar cambios
        </Button>
      </CardContent>
    </Card>
  )
}
