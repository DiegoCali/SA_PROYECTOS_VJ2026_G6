import * as React from "react"
import {
  createProfile as createProfileRequest,
  deleteProfile as deleteProfileRequest,
  listProfiles as listProfilesRequest,
  loginUser,
  logoutUser,
  registerUser,
  selectProfile as selectProfileRequest,
  updateCredentials as updateCredentialsRequest,
  updateProfile as updateProfileRequest,
  validateSession as validateSessionRequest,
  type GatewayProfile,
} from "@/api/auth.api"
import { getSubscriptionStatus } from "@/api/subscription.api"
import type { User, Profile } from "@/types/auth"
import { getColorForName, getInitialLetter, isImageAvatar } from "@/types/auth"
import { STORAGE_KEYS } from "@/lib/storage"

type AuthActionResult = Promise<{ success: boolean; error?: string }>

interface AuthContextState {
  user: User | null
  profiles: Profile[]
  activeProfile: Profile | null
  maxProfilesAllowed: number
  isAuthenticated: boolean
  isAdmin: boolean
  isLoadingAuth: boolean
  login: (email: string, password: string) => AuthActionResult
  register: (name: string, email: string, password: string) => AuthActionResult
  logout: () => Promise<void>
  selectProfile: (profileId: string) => AuthActionResult
  addProfile: (name: string, avatar: string, isKids: boolean) => AuthActionResult
  editProfile: (profileId: string, name: string, avatar: string) => AuthActionResult
  deleteProfile: (profileId: string) => AuthActionResult
  updateCredentials: (
    currentPassword: string,
    email?: string,
    password?: string
  ) => AuthActionResult
  updatePlan: (planId: string, maxProfiles?: number) => void
}

const AuthContext = React.createContext<AuthContextState | undefined>(undefined)

const USER_KEY = STORAGE_KEYS.AUTH_USER

function loadUserCache(): User | null {
  try {
    const stored = localStorage.getItem(USER_KEY)
    return stored ? (JSON.parse(stored) as User) : null
  } catch {
    return null
  }
}

function saveUserCache(user: User | null) {
  if (!user) {
    localStorage.removeItem(USER_KEY)
    return
  }

  localStorage.setItem(USER_KEY, JSON.stringify(user))
}

function mapGatewayProfile(profile: GatewayProfile): Profile {
  const name = profile.displayName.trim()
  const hasImageAvatar = Boolean(profile.avatarUrl)
  const maturityLevel = profile.maturityLevel.toUpperCase()

  return {
    id: profile.id,
    userId: profile.userId,
    name,
    avatar: hasImageAvatar ? profile.avatarUrl : getInitialLetter(name || "P"),
    avatarColor: getColorForName(name || "Perfil"),
    isKids: maturityLevel === "ADOLESCENTE",
  }
}

function mapUiMaturityLevel(isKids: boolean) {
  return isKids ? "ADOLESCENTE" : "GENERAL"
}

function buildCachedUser(base: Partial<User> & Pick<User, "id">): User {
  return {
    id: base.id,
    email: base.email ?? "",
    name: base.name ?? "Usuario",
    createdAt: base.createdAt ?? new Date().toISOString(),
    plan: base.plan ?? "basico",
    role: base.role,
  }
}

function normalizeError(error: unknown, fallback: string) {
  if (error instanceof Error && error.message) {
    return error.message
  }

  return fallback
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<User | null>(null)
  const [profiles, setProfiles] = React.useState<Profile[]>([])
  const [activeProfileId, setActiveProfileId] = React.useState<string | null>(null)
  const [maxProfilesAllowed, setMaxProfilesAllowed] = React.useState(5)
  const [isLoadingAuth, setIsLoadingAuth] = React.useState(true)

  React.useEffect(() => {
    let cancelled = false

    async function bootstrap() {
      try {
        const validation = await validateSessionRequest()
        const profilesResponse = await listProfilesRequest()
        const subscriptionStatus = await getSubscriptionStatus()
        const mappedProfiles = (profilesResponse.profiles ?? []).map(
          mapGatewayProfile
        )
        const cachedUser = loadUserCache()
        const hydratedUser = buildCachedUser({
          ...cachedUser,
          id: validation.userId,
          name:
            cachedUser?.name ||
            mappedProfiles.find((profile) => profile.id === validation.activeProfileId)
              ?.name ||
            mappedProfiles[0]?.name ||
            "Usuario",
          role: validation.rol,
        })

        if (cancelled) return

        setUser(hydratedUser)
        setProfiles(mappedProfiles)
        setActiveProfileId(validation.activeProfileId || null)
        setMaxProfilesAllowed(subscriptionStatus.maxProfiles || 5)
        saveUserCache(hydratedUser)
      } catch {
        if (cancelled) return

        setUser(null)
        setProfiles([])
        setActiveProfileId(null)
        setMaxProfilesAllowed(5)
        saveUserCache(null)
      } finally {
        if (!cancelled) {
          setIsLoadingAuth(false)
        }
      }
    }

    void bootstrap()

    return () => {
      cancelled = true
    }
  }, [])

  React.useEffect(() => {
    if (isLoadingAuth) return

    saveUserCache(user)
  }, [isLoadingAuth, user])

  const login = React.useCallback(async (email: string, password: string) => {
    try {
      const session = await loginUser(email, password)
      const [profilesResponse, subscriptionStatus] = await Promise.all([
        listProfilesRequest(),
        getSubscriptionStatus(),
      ])
      const validation = await validateSessionRequest()
      const mappedProfiles = (profilesResponse.profiles ?? []).map(
        mapGatewayProfile
      )
      const cachedUser = loadUserCache()
      const nextUser = buildCachedUser({
        ...cachedUser,
        id: session.userId,
        email,
        name: cachedUser?.name || mappedProfiles[0]?.name || "Usuario",
        role: validation.rol,
      })

      setUser(nextUser)
      setProfiles(mappedProfiles)
      setActiveProfileId(null)
      setMaxProfilesAllowed(subscriptionStatus.maxProfiles || 5)
      return { success: true }
    } catch (error) {
      return {
        success: false,
        error: normalizeError(error, "Correo o contrasena incorrectos"),
      }
    }
  }, [])

  const register = React.useCallback(
    async (name: string, email: string, password: string) => {
      try {
        const session = await registerUser(name, email, password)
        const nextUser = buildCachedUser({
          id: session.userId,
          name,
          email,
          createdAt: new Date().toISOString(),
          plan: "basico",
        })

        setUser(nextUser)
        setProfiles([])
        setActiveProfileId(null)
        setMaxProfilesAllowed(5)
        return { success: true }
      } catch (error) {
        return {
          success: false,
          error: normalizeError(error, "Error al crear la cuenta"),
        }
      }
    },
    []
  )

  const logout = React.useCallback(async () => {
    try {
      await logoutUser()
    } catch {
      // Clear local auth state even if the server-side session already expired.
    } finally {
      setUser(null)
      setProfiles([])
      setActiveProfileId(null)
      setMaxProfilesAllowed(5)
      saveUserCache(null)
    }
  }, [])

  const selectProfile = React.useCallback(async (profileId: string) => {
    try {
      const response = await selectProfileRequest(profileId)
      setActiveProfileId(response.activeProfileId)
      return { success: true }
    } catch (error) {
      return {
        success: false,
        error: normalizeError(error, "No se pudo seleccionar el perfil"),
      }
    }
  }, [])

  const addProfile = React.useCallback(
    async (name: string, avatar: string, isKids: boolean) => {
      if (profiles.length >= maxProfilesAllowed) {
        return {
          success: false,
          error: `Tu plan permite hasta ${maxProfilesAllowed} perfil${maxProfilesAllowed === 1 ? "" : "es"}`,
        }
      }

      try {
        const response = await createProfileRequest(
          name,
          isImageAvatar(avatar) ? avatar : undefined,
          mapUiMaturityLevel(isKids)
        )
        setProfiles((prev) => [...prev, mapGatewayProfile(response.profile)])
        return { success: true }
      } catch (error) {
        return {
          success: false,
          error: normalizeError(error, "Error al crear perfil"),
        }
      }
    },
    [maxProfilesAllowed, profiles.length]
  )

  const editProfile = React.useCallback(
    async (profileId: string, name: string, avatar: string) => {
      try {
        const existingProfile = profiles.find((profile) => profile.id === profileId)
        const response = await updateProfileRequest(
          profileId,
          name,
          isImageAvatar(avatar) ? avatar : undefined,
          mapUiMaturityLevel(Boolean(existingProfile?.isKids))
        )

        setProfiles((prev) =>
          prev.map((profile) =>
            profile.id === profileId ? mapGatewayProfile(response.profile) : profile
          )
        )

        return { success: true }
      } catch (error) {
        return {
          success: false,
          error: normalizeError(error, "Error al actualizar perfil"),
        }
      }
    },
    [profiles]
  )

  const deleteProfile = React.useCallback(async (profileId: string) => {
    try {
      await deleteProfileRequest(profileId)
      setProfiles((prev) => prev.filter((profile) => profile.id !== profileId))
      setActiveProfileId((current) => (current === profileId ? null : current))
      return { success: true }
    } catch (error) {
      return {
        success: false,
        error: normalizeError(error, "Error al eliminar perfil"),
      }
    }
  }, [])

  const updatePlan = React.useCallback(
    (planId: string, maxProfiles?: number) => {
      if (!user) return
      setUser({ ...user, plan: planId })
      if (maxProfiles !== undefined) setMaxProfilesAllowed(maxProfiles)
    },
    [user]
  )

  const updateCredentials = React.useCallback(
    async (currentPassword: string, email?: string, password?: string) => {
      try {
        await updateCredentialsRequest(currentPassword, email, password)

        setUser((currentUser) =>
          currentUser
            ? {
                ...currentUser,
                email: email ?? currentUser.email,
              }
            : currentUser
        )

        return { success: true }
      } catch (error) {
        return {
          success: false,
          error: normalizeError(error, "Error al actualizar credenciales"),
        }
      }
    },
    []
  )

  const activeProfile = profiles.find((profile) => profile.id === activeProfileId) ?? null
  const isAuthenticated = Boolean(user)
  const isAdmin = user?.role?.toUpperCase() === "ADMIN"

  const value = React.useMemo(
    () => ({
      user,
      profiles,
      activeProfile,
      maxProfilesAllowed,
      isAuthenticated,
      isAdmin,
      isLoadingAuth,
      login,
      register,
      logout,
      selectProfile,
      addProfile,
      editProfile,
      deleteProfile,
      updateCredentials,
      updatePlan,
    }),
    [
      activeProfile,
      addProfile,
      deleteProfile,
      editProfile,
      isAuthenticated,
      isAdmin,
      isLoadingAuth,
      login,
      logout,
      profiles,
      register,
      selectProfile,
      updateCredentials,
      updatePlan,
      user,
      maxProfilesAllowed,
    ]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = React.useContext(AuthContext)
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return context
}
