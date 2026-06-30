import { API_ROUTES } from "@/api/config"
import { apiDelete, apiGet, apiPatch, apiPost } from "@/api/client"

export interface AuthSessionResponse {
  success: boolean
  userId: string
  sessionId: string
  expiresAt: number | { low: number; high: number; unsigned: boolean }
  errorMessage: string
}

export interface AuthValidationResponse {
  isValid: boolean
  userId: string
  sessionId: string
  activeProfileId: string
  rol?: string
  errorMessage: string
}

export interface AuthOperationResponse {
  success: boolean
  errorMessage: string
}

export interface AuthProfileResponse {
  success: boolean
  profile: GatewayProfile
  errorMessage: string
}

export interface AuthProfilesResponse {
  success: boolean
  profiles: GatewayProfile[]
  errorMessage: string
}

export interface SelectProfileResponse {
  success: boolean
  activeProfileId: string
  expiresAt?: number | { low: number; high: number; unsigned: boolean }
  errorMessage: string
}

export interface GatewayProfile {
  id: string
  userId: string
  displayName: string
  avatarUrl: string
  maturityLevel: string
  hasParentalPin: boolean
  createdAt: number
}

export interface ParentalAccessResponse {
  success: boolean
  allowed: boolean
  requiresPin: boolean
  errorMessage: string
}

export function registerUser(name: string, email: string, password: string) {
  return apiPost<AuthSessionResponse>(API_ROUTES.auth.register, {
    name,
    email,
    password,
  })
}

export function loginUser(email: string, password: string) {
  return apiPost<AuthSessionResponse>(API_ROUTES.auth.login, { email, password })
}

export function logoutUser() {
  return apiPost<AuthOperationResponse>(API_ROUTES.auth.logout, {})
}

export function validateSession() {
  return apiGet<AuthValidationResponse>(API_ROUTES.auth.validateSession)
}

export function updateCredentials(
  currentPassword: string,
  newEmail?: string,
  newPassword?: string
) {
  return apiPatch<AuthOperationResponse>(API_ROUTES.auth.updateCredentials, {
    currentPassword,
    newEmail,
    newPassword,
  })
}

export function listProfiles() {
  return apiGet<AuthProfilesResponse>(API_ROUTES.profiles.list)
}

export function createProfile(
  displayName: string,
  avatarUrl?: string,
  maturityLevel = "GENERAL"
) {
  return apiPost<AuthProfileResponse>(API_ROUTES.profiles.create, {
    displayName,
    avatarUrl,
    maturityLevel,
  })
}

export function updateProfile(
  profileId: string,
  displayName: string,
  avatarUrl?: string,
  maturityLevel = "GENERAL"
) {
  return apiPatch<AuthProfileResponse>(API_ROUTES.profiles.update(profileId), {
    displayName,
    avatarUrl,
    maturityLevel,
  })
}

export function setProfileParentalPin(profileId: string, pin: string) {
  return apiPatch<AuthOperationResponse>(API_ROUTES.profiles.parentalPin(profileId), {
    pin,
  })
}

export function clearProfileParentalPin(profileId: string) {
  return apiDelete<AuthOperationResponse>(API_ROUTES.profiles.parentalPin(profileId))
}

export function deleteProfile(profileId: string) {
  return apiDelete<AuthOperationResponse>(API_ROUTES.profiles.remove(profileId))
}

export function selectProfile(profileId: string) {
  return apiPost<SelectProfileResponse>(API_ROUTES.profiles.select(profileId), {})
}

export function checkParentalAccess(contentId: string, pin?: string) {
  return apiPost<ParentalAccessResponse>(API_ROUTES.catalog.parentalCheck(contentId), {
    pin,
  })
}
