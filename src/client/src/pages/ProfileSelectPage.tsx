import { useState } from "react"
import { useNavigate, Navigate } from "react-router-dom"
import { Plus, Pencil, Trash2, Play } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { useAuth } from "@/contexts/AuthContext"
import { isImageAvatar, getInitialLetter } from "@/types/auth"
import ProfileFormPanel from "./profile-select/ProfileFormPanel"

export default function ProfileSelectPage() {
  const {
    profiles,
    activeProfile,
    maxProfilesAllowed,
    selectProfile,
    addProfile,
    editProfile,
    deleteProfile,
    logout,
    isAdmin,
  } = useAuth()
  const navigate = useNavigate()

  if (isAdmin) {
    return <Navigate to="/admin" replace />
  }

  const [isAdding, setIsAdding] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [error, setError] = useState("")

  const handleSelectProfile = async (profileId: string) => {
    const result = await selectProfile(profileId)
    if (result.success) {
      navigate("/catalogo")
      return
    }

    setError(result.error ?? "No se pudo seleccionar el perfil")
  }

  const handleAdd = async (name: string, avatar: string, isKids: boolean) => {
    if (!name.trim()) {
      setError("El nombre es obligatorio")
      return
    }
    const result = await addProfile(name.trim(), avatar, isKids)
    if (result.success) {
      setIsAdding(false)
      setError("")
    } else {
      setError(result.error ?? "Error al crear perfil")
    }
  }

  const handleEdit = (profileId: string) => async (name: string, avatar: string) => {
    if (!name.trim()) {
      setError("El nombre es obligatorio")
      return
    }
    const result = await editProfile(profileId, name.trim(), avatar)
    if (result.success) {
      setEditingId(null)
      setError("")
      return
    }

    setError(result.error ?? "Error al actualizar perfil")
  }

  const startEdit = (profileId: string) => {
    setEditingId(profileId)
    setIsAdding(false)
    setError("")
  }

  const startAdd = () => {
    setIsAdding(true)
    setEditingId(null)
    setError("")
  }

  const handleDelete = async (profileId: string) => {
    if (profiles.length <= 1) {
      setError("Debe haber al menos un perfil")
      return
    }
    const result = await deleteProfile(profileId)
    if (!result.success) {
      setError(result.error ?? "Error al eliminar perfil")
    }
  }

  const handleLogout = async () => {
    await logout()
    navigate("/login")
  }

  return (
    <div className="flex min-h-svh flex-col items-center justify-center bg-background px-4">
      <div className="w-full max-w-3xl space-y-8">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-foreground md:text-4xl">
            Quien esta viendo?
          </h1>
          <p className="mt-2 text-muted-foreground">
            Selecciona tu perfil para continuar
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            Tu plan actual permite hasta {maxProfilesAllowed} perfil{maxProfilesAllowed === 1 ? "" : "es"}.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-6">
          {profiles.map((profile) => (
            <div
              key={profile.id}
              className="group relative flex flex-col items-center gap-2"
            >
              <div className="relative">
                <button
                  onClick={() => handleSelectProfile(profile.id)}
                  className={`flex h-24 w-24 items-center justify-center overflow-hidden rounded-xl border-2 text-3xl font-bold text-white transition-all hover:scale-105 md:h-28 md:w-28 md:text-4xl ${
                    activeProfile?.id === profile.id
                      ? "border-primary"
                      : "border-border hover:border-primary/50"
                  } ${profile.avatarColor}`}
                >
                  {isImageAvatar(profile.avatar) ? (
                    <img
                      src={profile.avatar}
                      alt={profile.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    getInitialLetter(profile.name)
                  )}
                </button>
                {profile.isKids && (
                  <Badge className="absolute -right-2 -bottom-2 bg-accent px-1.5 text-[10px] text-accent-foreground shadow-sm">
                    Ninos
                  </Badge>
                )}
              </div>
              <span className="text-sm font-medium text-foreground">
                {profile.name}
              </span>

              <div className="absolute -top-2 -right-2 flex gap-1 md:hidden md:group-hover:flex">
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    startEdit(profile.id)
                  }}
                  className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md"
                >
                  <Pencil className="h-3 w-3" />
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    handleDelete(profile.id)
                  }}
                  className="flex h-6 w-6 items-center justify-center rounded-full bg-red-500 text-white shadow-md"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            </div>
          ))}

          {profiles.length < maxProfilesAllowed && !isAdding && (
            <div className="flex flex-col items-center gap-2">
              <button
                onClick={startAdd}
                className="flex h-24 w-24 flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-border text-muted-foreground transition-all hover:border-primary hover:text-primary md:h-28 md:w-28"
              >
                <Plus className="h-8 w-8" />
                <span className="text-xs">Agregar</span>
              </button>
              <span className="invisible text-sm font-medium">_</span>
            </div>
          )}
        </div>

        {profiles.length === 0 && !isAdding && (
          <div className="mx-auto max-w-md rounded-xl border border-border bg-card p-5 text-center text-sm text-muted-foreground">
            Aun no tienes perfiles creados. Crea tu primer perfil para comenzar a ver contenido.
          </div>
        )}

        {isAdding && (
          <ProfileFormPanel
            mode="add"
            onSubmit={handleAdd}
            onCancel={() => {
              setIsAdding(false)
              setError("")
            }}
            error={error}
          />
        )}

        {editingId && (
          <ProfileFormPanel
            mode="edit"
            initialName={profiles.find((p) => p.id === editingId)?.name}
            initialAvatar={profiles.find((p) => p.id === editingId)?.avatar}
            onSubmit={(name, avatar) => handleEdit(editingId)(name, avatar)}
            onCancel={() => {
              setEditingId(null)
              setError("")
            }}
            error={error}
          />
        )}

        <div className="flex justify-center gap-4 pt-4">
          <Button variant="outline" onClick={handleLogout}>
            Cerrar sesion
          </Button>
          {activeProfile && (
            <Button onClick={() => navigate("/catalogo")} className="gap-2">
              <Play className="h-4 w-4" />
              Continuar como {activeProfile.name}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
