import { API_ROUTES } from "@/api/config"
import { apiDelete, apiGet, apiPost } from "@/api/client"

export interface RatingRecordResponse {
  id: string
  profileId: string
  contentId: string
  ratingType: string
  stars: number
  recommended: boolean
  hasStars: boolean
  hasRecommended: boolean
  createdAt: number | { low: number; high: number; unsigned: boolean }
  updatedAt: number | { low: number; high: number; unsigned: boolean }
}

export interface RatingResponse {
  success: boolean
  rating?: RatingRecordResponse
  errorMessage?: string
}

export interface RatingSummaryResponse {
  success: boolean
  summary?: {
    contentId: string
    averageStars: number
    ratingsCount: number
    recommendationsCount: number
    thumbsUpCount: number
    thumbsDownCount: number
    recommendationPercentage: number
  }
  errorMessage?: string
}

export interface RatingAverageResponse {
  contentId: string
  average: number
  recommendationPercentage: number
}

export interface RatingCountResponse {
  contentId: string
  count: number
  recommendationsCount: number
}

export interface RatingOperationResponse {
  success: boolean
  errorMessage?: string
}

export function rateMovie(contentId: number | string, value: number) {
  return apiPost<RatingResponse>(`${API_ROUTES.ratings.base(contentId)}`, {
    value,
    recommended: value >= 4,
  })
}

export function getMyRating(contentId: number | string) {
  return apiGet<RatingResponse>(`${API_ROUTES.ratings.base(contentId)}/me`)
}

export function getRatingSummary(contentId: number | string) {
  return apiGet<RatingSummaryResponse>(`${API_ROUTES.ratings.base(contentId)}/summary`)
}

export function getRatingAverage(contentId: number | string) {
  return apiGet<RatingAverageResponse>(`${API_ROUTES.ratings.base(contentId)}/average`)
}

export function getRatingCount(contentId: number | string) {
  return apiGet<RatingCountResponse>(`${API_ROUTES.ratings.base(contentId)}/count`)
}

export function deleteMyRating(contentId: number | string) {
  return apiDelete<RatingOperationResponse>(`${API_ROUTES.ratings.base(contentId)}`)
}
