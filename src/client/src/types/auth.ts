export interface User {
  id: string
  email: string
  name: string
  createdAt: string
  plan: string
  role?: string
}

export interface Profile {
  id: string
  userId: string
  name: string
  avatar: string
  avatarColor: string
  isKids: boolean
  maturityLevel: string
  hasParentalPin: boolean
}

export interface AuthState {
  user: User | null
  profiles: Profile[]
  activeProfileId: string | null
  token: string | null
}

export const PROFILE_AVATARS = [
  "https://api.dicebear.com/7.x/avataaars/svg?seed=Felix",
  "https://api.dicebear.com/7.x/avataaars/svg?seed=Aneka",
  "https://api.dicebear.com/7.x/bottts/svg?seed=Robot1",
  "https://api.dicebear.com/7.x/bottts/svg?seed=Robot2",
  "https://api.dicebear.com/7.x/fun-emoji/svg?seed=Happy",
  "https://api.dicebear.com/7.x/fun-emoji/svg?seed=Cool",
  "https://api.dicebear.com/7.x/pixel-art/svg?seed=Pixel1",
  "https://api.dicebear.com/7.x/pixel-art/svg?seed=Pixel2",
]

export const AVATAR_COLORS = [
  "bg-purple-500",
  "bg-pink-500",
  "bg-blue-500",
  "bg-green-500",
  "bg-yellow-500",
  "bg-orange-500",
  "bg-indigo-500",
  "bg-teal-500",
  "bg-orange-500",
  "bg-cyan-500",
  "bg-rose-500",
  "bg-emerald-500",
]

export const MAX_PROFILES = 5

export function getAvatarColor(avatar: string): string {
  const idx = PROFILE_AVATARS.indexOf(avatar)
  return AVATAR_COLORS[idx % AVATAR_COLORS.length]
}

export function getInitialLetter(name: string): string {
  return name.charAt(0).toUpperCase()
}

export function isImageAvatar(avatar: string): boolean {
  return avatar.startsWith("http://") || avatar.startsWith("https://")
}

export function getColorForName(name: string): string {
  let hash = 0
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash)
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length]
}
