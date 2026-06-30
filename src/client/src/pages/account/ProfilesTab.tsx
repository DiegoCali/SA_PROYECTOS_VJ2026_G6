import { useState } from "react"
import { Plus, Pencil, Trash2, Check } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { useAuth } from "@/contexts/AuthContext"
import { isImageAvatar, getInitialLetter } from "@/types/auth"
import AvatarSelector from "@/components/features/AvatarSelector"

export default function ProfilesTab() {
  const {
    profiles,
    maxProfilesAllowed,
    addProfile,
    editProfile,
    deleteProfile,
    setProfileParentalPin,
    clearProfileParentalPin,
  } = useAuth()

  const [newProfileName, setNewProfileName] = useState("")
  const [newProfileAvatar, setNewProfileAvatar] = useState("")
  const [newProfileIsKids, setNewProfileIsKids] = useState(false)
  const [newProfilePin, setNewProfilePin] = useState("")
  const [showAddProfile, setShowAddProfile] = useState(false)

  const [editingProfileId, setEditingProfileId] = useState<string | null>(null)
  const [editName, setEditName] = useState("")
  const [editAvatar, setEditAvatar] = useState("")
  const [editIsKids, setEditIsKids] = useState(false)
  const [editPin, setEditPin] = useState("")

  const [profileMsg, setProfileMsg] = useState("")

  const handleAddProfile = async () => {
    if (!newProfileName.trim()) {
      setProfileMsg("El nombre es obligatorio")
      return
    }
    if (newProfilePin && !/^\d{4}$/.test(newProfilePin)) {
      setProfileMsg("El PIN debe tener 4 digitos")
      return
    }
    const result = await addProfile(
      newProfileName.trim(),
      newProfileAvatar,
      newProfileIsKids,
      newProfilePin || undefined
    )
    if (result.success) {
      setNewProfileName("")
      setNewProfileAvatar("")
      setNewProfileIsKids(false)
      setNewProfilePin("")
      setShowAddProfile(false)
      setProfileMsg("")
    } else {
      setProfileMsg(result.error ?? "Error")
    }
  }

  const startEditProfile = (id: string) => {
    const p = profiles.find((pr) => pr.id === id)
    if (p) {
      setEditName(p.name)
      setEditAvatar(p.avatar)
      setEditIsKids(p.isKids)
      setEditPin("")
      setEditingProfileId(id)
    }
  }

  const handleEditProfile = async () => {
    if (!editingProfileId || !editName.trim()) return
    if (editPin && !/^\d{4}$/.test(editPin)) {
      setProfileMsg("El PIN debe tener 4 digitos")
      return
    }
    const result = await editProfile(editingProfileId, editName.trim(), editAvatar, editIsKids)
    if (!result.success) {
      setProfileMsg(result.error ?? "Error")
      return
    }
    if (editPin) {
      const pinResult = await setProfileParentalPin(editingProfileId, editPin)
      if (!pinResult.success) {
        setProfileMsg(pinResult.error ?? "Error")
        return
      }
    }
    setEditingProfileId(null)
    setEditPin("")
    setProfileMsg("Perfil actualizado")
    setTimeout(() => setProfileMsg(""), 2000)
  }

  const handleClearPin = async (id: string) => {
    const result = await clearProfileParentalPin(id)
    if (!result.success) {
      setProfileMsg(result.error ?? "Error")
      return
    }
    setProfileMsg("PIN parental eliminado")
    setTimeout(() => setProfileMsg(""), 2000)
  }

  const handleDeleteProfile = async (id: string) => {
    if (profiles.length <= 1) {
      setProfileMsg("Debe haber al menos un perfil")
      return
    }
    const result = await deleteProfile(id)
    if (!result.success) {
      setProfileMsg(result.error ?? "Error")
      return
    }
    setProfileMsg("Perfil eliminado")
    setTimeout(() => setProfileMsg(""), 2000)
  }

  return (
    <>
      {profileMsg && (
        <div className="mb-4 rounded-lg border border-primary/20 bg-primary/10 p-3 text-sm text-primary">
          {profileMsg}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>
            Perfiles ({profiles.length}/{maxProfilesAllowed})
          </CardTitle>
          <CardDescription>
            Administra los perfiles de tu cuenta
          </CardDescription>
          <p className="text-sm text-muted-foreground">
            Tu suscripcion permite hasta {maxProfilesAllowed} perfil{maxProfilesAllowed === 1 ? "" : "es"}.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            {profiles.map((profile) => (
              <div
                key={profile.id}
                className="flex items-center gap-3 rounded-lg border border-border p-3"
              >
                {editingProfileId === profile.id ? (
                  <div className="flex-1 space-y-2">
                    <Input
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="h-8 text-sm"
                    />
                    <AvatarSelector
                      value={editAvatar}
                      onChange={setEditAvatar}
                      name={editName}
                      size="sm"
                      maxAvatars={6}
                    />
                    <label className="flex items-center gap-2 text-xs text-muted-foreground">
                      <input
                        type="checkbox"
                        checked={editIsKids}
                        onChange={(e) => setEditIsKids(e.target.checked)}
                      />
                      Perfil infantil
                    </label>
                    <Input
                      value={editPin}
                      onChange={(e) => setEditPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                      inputMode="numeric"
                      placeholder={profile.hasParentalPin ? "Nuevo PIN parental" : "PIN parental de 4 digitos"}
                      className="h-8 text-sm"
                    />
                    <div className="flex gap-1">
                      <Button
                        size="sm"
                        onClick={handleEditProfile}
                        className="gap-1"
                      >
                        <Check className="h-3 w-3" /> Guardar
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setEditingProfileId(null)}
                      >
                        Cancelar
                      </Button>
                      {profile.hasParentalPin && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleClearPin(profile.id)}
                        >
                          Quitar PIN
                        </Button>
                      )}
                    </div>
                  </div>
                ) : (
                  <>
                    <div
                      className={`flex h-12 w-12 items-center justify-center overflow-hidden rounded-full text-xl font-bold text-white ${profile.avatarColor}`}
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
                    </div>
                    <div className="flex-1">
                      <p className="font-medium text-foreground">
                        {profile.name}
                      </p>
                      {profile.isKids && (
                        <Badge variant="secondary" className="mt-0.5 text-xs">
                          Ninos
                        </Badge>
                      )}
                      {profile.hasParentalPin && (
                        <Badge variant="outline" className="ml-1 mt-0.5 text-xs">
                          PIN
                        </Badge>
                      )}
                    </div>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => startEditProfile(profile.id)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => handleDeleteProfile(profile.id)}
                        className="text-red-500 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>

          {profiles.length < maxProfilesAllowed && !showAddProfile && (
            <Button
              variant="outline"
              className="w-full gap-2"
              onClick={() => setShowAddProfile(true)}
            >
              <Plus className="h-4 w-4" /> Agregar perfil
            </Button>
          )}

          {showAddProfile && (
            <div className="space-y-3 rounded-lg border border-border p-4">
              <Input
                value={newProfileName}
                onChange={(e) => setNewProfileName(e.target.value)}
                placeholder="Nombre del perfil"
                maxLength={20}
              />
              <AvatarSelector
                value={newProfileAvatar}
                onChange={setNewProfileAvatar}
                name={newProfileName}
              />
              <label className="flex items-center gap-2 text-sm text-muted-foreground">
                <input
                  type="checkbox"
                  checked={newProfileIsKids}
                  onChange={(e) => setNewProfileIsKids(e.target.checked)}
                />
                Perfil infantil
              </label>
              <Input
                value={newProfilePin}
                onChange={(e) => setNewProfilePin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                inputMode="numeric"
                placeholder="PIN parental de 4 digitos"
              />
              <div className="flex gap-2">
                <Button onClick={handleAddProfile} className="flex-1">
                  Crear perfil
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => setShowAddProfile(false)}
                >
                  Cancelar
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </>
  )
}
