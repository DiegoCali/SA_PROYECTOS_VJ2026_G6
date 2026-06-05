import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import AvatarSelector from "@/components/features/AvatarSelector"

interface ProfileFormPanelProps {
  mode: "add" | "edit"
  initialName?: string
  initialAvatar?: string
  onSubmit: (name: string, avatar: string, isKids: boolean) => void
  onCancel: () => void
  error?: string
}

export default function ProfileFormPanel({
  mode,
  initialName = "",
  initialAvatar = "",
  onSubmit,
  onCancel,
  error,
}: ProfileFormPanelProps) {
  const [name, setName] = useState(initialName)
  const [avatar, setAvatar] = useState(initialAvatar)
  const [isKids, setIsKids] = useState(false)

  return (
    <div className="mx-auto max-w-sm space-y-4 rounded-xl border border-border bg-card p-6">
      <h3 className="text-center font-semibold text-foreground">
        {mode === "edit" ? "Editar Perfil" : "Nuevo Perfil"}
      </h3>

      {error && (
        <div className="rounded-lg border border-red-500/20 bg-red-500/10 p-2 text-center text-sm text-red-500">
          {error}
        </div>
      )}

      <div className="space-y-2">
        <label className="text-sm font-medium text-foreground">Nombre</label>
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Nombre del perfil"
          maxLength={20}
        />
      </div>

      <div className="space-y-2">
        <label className="text-sm font-medium text-foreground">Avatar</label>
        <AvatarSelector
          value={avatar}
          onChange={setAvatar}
          name={name}
          size="lg"
        />
      </div>

      {mode === "add" && (
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={isKids}
            onChange={(e) => setIsKids(e.target.checked)}
            className="rounded border-border"
          />
          <span className="text-sm text-foreground">Perfil para ninos</span>
        </label>
      )}

      <div className="flex gap-2">
        <Button variant="outline" className="flex-1" onClick={onCancel}>
          Cancelar
        </Button>
        <Button
          className="flex-1"
          onClick={() => onSubmit(name, avatar, isKids)}
        >
          {mode === "edit" ? "Guardar" : "Crear"}
        </Button>
      </div>
    </div>
  )
}
