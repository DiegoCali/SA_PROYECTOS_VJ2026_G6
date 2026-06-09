import { API_ROUTES } from "@/api/config"
import { apiGet, apiPost } from "@/api/client"

export interface SubscriptionPlan {
  id: string
  nombre: string
  descripcion: string
  precioMonto: number
  codigoMoneda: string
  maxPerfiles: number
  calidadVideo: string
  activo: boolean
}

export interface PlansResponse {
  plans: SubscriptionPlan[]
  currency: string
  isFallbackCurrency: boolean
  isFromCache?: boolean
}

export interface PaySubscriptionPayload {
  plan_id: string
  currency: string
  card_number: string
  card_holder: string
  expiry_month: string
  expiry_year: string
}

export interface PaySubscriptionResponse {
  success: boolean
  subscriptionId: string
  paymentId: string
  amountPaid: number
  currency: string
  errorMessage: string
}

export interface SubscriptionStatusResponse {
  active: boolean
  subscriptionId: string
  planId: string
  maxProfiles: number
  errorMessage: string
}

export interface SubscriptionDetailResponse {
  active: boolean
  subscriptionId: string
  planId: string
  planNombre: string
  maxPerfiles: number
  calidadVideo: string
  estado: string
  iniciadoEn: number | { low: number; high: number; unsigned: boolean }
  proximoCobroEn: number | { low: number; high: number; unsigned: boolean }
  planPendienteId: string
  planPendienteNombre: string
  errorMessage: string
}

export interface SubscriptionOperationResponse {
  success: boolean
  message: string
}

export function getPlans(currency: string) {
  const query = new URLSearchParams({ currency })
  return apiGet<PlansResponse>(`${API_ROUTES.subscriptions.plans}?${query.toString()}`)
}

export function paySubscription(payload: PaySubscriptionPayload) {
  return apiPost<PaySubscriptionResponse>(API_ROUTES.subscriptions.pay, payload)
}

export function getSubscriptionStatus() {
  return apiGet<SubscriptionStatusResponse>(API_ROUTES.subscriptions.status)
}

export function getSubscriptionDetail() {
  return apiGet<SubscriptionDetailResponse>(API_ROUTES.subscriptions.detail)
}

export function cancelSubscription() {
  return apiPost<SubscriptionOperationResponse>(API_ROUTES.subscriptions.cancel, {})
}

export function changeSubscriptionPlan(newPlanId: string) {
  return apiPost<SubscriptionOperationResponse>(API_ROUTES.subscriptions.changePlan, {
    new_plan_id: newPlanId,
  })
}

export function toEpochMillis(
  value: number | { low: number; high: number; unsigned: boolean } | undefined
) {
  if (typeof value === "number") {
    return value
  }

  if (!value || typeof value.low !== "number" || typeof value.high !== "number") {
    return 0
  }

  return value.high * 2 ** 32 + (value.low >>> 0)
}
