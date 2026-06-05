import * as React from "react"
import type { User, Profile, AuthState } from "@/types/auth"
import {
  getInitialLetter,
  getColorForName,
  isImageAvatar,
  PROFILE_AVATARS,
} from "@/types/auth"
import { STORAGE_KEYS } from "@/lib/storage"

interface AuthContextState {
  user: User | null
  profiles: Profile[]
  activeProfile: Profile | null
  isAuthenticated: boolean
  login: (
    email: string,
    password: string
  ) => { success: boolean; error?: string }
  register: (
    name: string,
    email: string,
    password: string
  ) => { success: boolean; error?: string }
  logout: () => void
  selectProfile: (profileId: string) => void
  addProfile: (
    name: string,
    avatar: string,
    isKids: boolean
  ) => { success: boolean; error?: string }
  editProfile: (profileId: string, name: string, avatar: string) => void
  deleteProfile: (profileId: string) => void
  updateCredentials: (email?: string, password?: string) => void
  updatePlan: (planId: string) => void
}

const AuthContext = React.createContext<AuthContextState | undefined>(undefined)

const USERS_KEY = STORAGE_KEYS.USERS
const SESSION_KEY = STORAGE_KEYS.SESSION
const PROFILES_KEY = STORAGE_KEYS.PROFILES

const DEMO_USER: User = {
  id: "demo-user-1",
  email: "demo@quetxal.tv",
  password: "123456",
  name: "Usuario Demo",
  createdAt: new Date().toISOString(),
  plan: "estandar",
}

const DEMO_PROFILES: Profile[] = [
  {
    id: "demo-p1",
    userId: "demo-user-1",
    name: "Demo",
    avatar: PROFILE_AVATARS[0],
    avatarColor: "bg-purple-500",
    isKids: false,
  },
  {
    id: "demo-p2",
    userId: "demo-user-1",
    name: "Familia",
    avatar: PROFILE_AVATARS[2],
    avatarColor: "bg-blue-500",
    isKids: false,
  },
  {
    id: "demo-p3",
    userId: "demo-user-1",
    name: "Ninos",
    avatar: PROFILE_AVATARS[4],
    avatarColor: "bg-green-500",
    isKids: true,
  },
]

function loadUsers(): User[] {
  try {
    const stored = localStorage.getItem(USERS_KEY)
    if (stored) {
      const users = JSON.parse(stored) as User[]
      if (!users.find((u) => u.id === DEMO_USER.id)) {
        users.push(DEMO_USER)
        localStorage.setItem(USERS_KEY, JSON.stringify(users))
      }
      return users
    }
  } catch {
    // ignore
  }
  localStorage.setItem(USERS_KEY, JSON.stringify([DEMO_USER]))
  return [DEMO_USER]
}

function loadProfilesForUser(userId: string): Profile[] {
  try {
    const stored = localStorage.getItem(PROFILES_KEY)
    if (stored) {
      const all = JSON.parse(stored) as Profile[]
      const userProfiles = all.filter((p) => p.userId === userId)
      if (userId === DEMO_USER.id && userProfiles.length === 0) {
        localStorage.setItem(
          PROFILES_KEY,
          JSON.stringify([...all, ...DEMO_PROFILES])
        )
        return DEMO_PROFILES
      }
      return userProfiles
    }
  } catch {
    // ignore
  }
  if (userId === DEMO_USER.id) {
    localStorage.setItem(PROFILES_KEY, JSON.stringify(DEMO_PROFILES))
    return DEMO_PROFILES
  }
  return []
}

function saveUsers(users: User[]) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users))
}

function saveAllProfiles(profiles: Profile[]) {
  localStorage.setItem(PROFILES_KEY, JSON.stringify(profiles))
}

function loadSession(): AuthState {
  try {
    const stored = localStorage.getItem(SESSION_KEY)
    if (stored) return JSON.parse(stored)
  } catch {
    // ignore
  }
  return { user: null, profiles: [], activeProfileId: null, token: null }
}

function saveSession(state: AuthState) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(state))
}

function generateId(): string {
  return Math.random().toString(36).substring(2, 10) + Date.now().toString(36)
}

function generateToken(): string {
  return "qtx-" + generateId() + "-" + generateId()
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<User | null>(null)
  const [profiles, setProfiles] = React.useState<Profile[]>([])
  const [activeProfileId, setActiveProfileId] = React.useState<string | null>(
    null
  )
  const [isInitialized, setIsInitialized] = React.useState(false)

  React.useEffect(() => {
    const session = loadSession()
    if (session.user && session.token) {
      const users = loadUsers()
      const found = users.find((u) => u.id === session.user!.id)
      if (found) {
        setUser(found)
        const userProfiles = loadProfilesForUser(found.id)
        setProfiles(userProfiles)
        setActiveProfileId(session.activeProfileId)
      }
    }
    setIsInitialized(true)
  }, [])

  React.useEffect(() => {
    if (isInitialized) {
      saveSession({
        user,
        profiles,
        activeProfileId,
        token: user ? "active" : null,
      })
    }
  }, [user, profiles, activeProfileId, isInitialized])

  const login = React.useCallback((email: string, password: string) => {
    const users = loadUsers()
    const found = users.find(
      (u) =>
        u.email.toLowerCase() === email.toLowerCase() && u.password === password
    )
    if (!found) {
      return { success: false, error: "Correo o contrasena incorrectos" }
    }
    const userProfiles = loadProfilesForUser(found.id)
    setUser(found)
    setProfiles(userProfiles)
    setActiveProfileId(null)
    saveSession({
      user: found,
      profiles: userProfiles,
      activeProfileId: null,
      token: generateToken(),
    })
    return { success: true }
  }, [])

  const register = React.useCallback(
    (name: string, email: string, password: string) => {
      const users = loadUsers()
      if (users.find((u) => u.email.toLowerCase() === email.toLowerCase())) {
        return { success: false, error: "Ya existe una cuenta con ese correo" }
      }
      const newUser: User = {
        id: generateId(),
        email,
        password,
        name,
        createdAt: new Date().toISOString(),
        plan: "basico",
      }
      const newProfile: Profile = {
        id: generateId(),
        userId: newUser.id,
        name,
        avatar: getInitialLetter(name),
        avatarColor: getColorForName(name),
        isKids: false,
      }
      const updatedUsers = [...users, newUser]
      saveUsers(updatedUsers)
      const allProfiles = (() => {
        try {
          const s = localStorage.getItem(PROFILES_KEY)
          return s ? (JSON.parse(s) as Profile[]) : []
        } catch {
          return []
        }
      })()
      saveAllProfiles([...allProfiles, newProfile])
      setUser(newUser)
      setProfiles([newProfile])
      setActiveProfileId(newProfile.id)
      saveSession({
        user: newUser,
        profiles: [newProfile],
        activeProfileId: newProfile.id,
        token: generateToken(),
      })
      return { success: true }
    },
    []
  )

  const logout = React.useCallback(() => {
    setUser(null)
    setProfiles([])
    setActiveProfileId(null)
    localStorage.removeItem(SESSION_KEY)
  }, [])

  const selectProfile = React.useCallback((profileId: string) => {
    setActiveProfileId(profileId)
  }, [])

  const addProfile = React.useCallback(
    (name: string, avatar: string, isKids: boolean) => {
      if (profiles.length >= 5) {
        return { success: false, error: "Maximo 5 perfiles por cuenta" }
      }
      const finalAvatar = isImageAvatar(avatar)
        ? avatar
        : getInitialLetter(name)
      const finalColor = isImageAvatar(avatar)
        ? getColorForName(name)
        : getColorForName(name)
      const newProfile: Profile = {
        id: generateId(),
        userId: user!.id,
        name,
        avatar: finalAvatar,
        avatarColor: finalColor,
        isKids,
      }
      setProfiles((prev) => [...prev, newProfile])
      const allStored = (() => {
        try {
          const s = localStorage.getItem(PROFILES_KEY)
          return s ? (JSON.parse(s) as Profile[]) : []
        } catch {
          return []
        }
      })()
      saveAllProfiles([
        ...allStored.filter((p) => p.userId !== user!.id),
        ...profiles,
        newProfile,
      ])
      return { success: true }
    },
    [profiles, user]
  )

  const editProfile = React.useCallback(
    (profileId: string, name: string, avatar: string) => {
      const finalAvatar = isImageAvatar(avatar)
        ? avatar
        : getInitialLetter(name)
      setProfiles((prev) =>
        prev.map((p) =>
          p.id === profileId
            ? {
                ...p,
                name,
                avatar: finalAvatar,
                avatarColor: getColorForName(name),
              }
            : p
        )
      )
    },
    []
  )

  const deleteProfile = React.useCallback(
    (profileId: string) => {
      setProfiles((prev) => prev.filter((p) => p.id !== profileId))
      if (activeProfileId === profileId) {
        setActiveProfileId(null)
      }
    },
    [activeProfileId]
  )

  const updatePlan = React.useCallback(
    (planId: string) => {
      if (!user) return
      const users = loadUsers()
      const idx = users.findIndex((u) => u.id === user.id)
      if (idx === -1) return
      users[idx].plan = planId
      saveUsers(users)
      setUser(users[idx])
    },
    [user]
  )

  const updateCredentials = React.useCallback(
    (email?: string, password?: string) => {
      if (!user) return
      const users = loadUsers()
      const idx = users.findIndex((u) => u.id === user.id)
      if (idx === -1) return
      if (email) users[idx].email = email
      if (password) users[idx].password = password
      saveUsers(users)
      setUser(users[idx])
    },
    [user]
  )

  const activeProfile = profiles.find((p) => p.id === activeProfileId) ?? null
  const isAuthenticated = !!user

  const value = React.useMemo(
    () => ({
      user,
      profiles,
      activeProfile,
      isAuthenticated,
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
      user,
      profiles,
      activeProfile,
      isAuthenticated,
      login,
      register,
      logout,
      selectProfile,
      addProfile,
      editProfile,
      deleteProfile,
      updateCredentials,
      updatePlan,
    ]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = React.useContext(AuthContext)
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return context
}
