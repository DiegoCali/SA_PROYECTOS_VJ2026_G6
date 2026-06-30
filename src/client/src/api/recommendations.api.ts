import { API_ROUTES } from "@/api/config"
import { apiGet } from "@/api/client"

export interface RecommendationItem {
  contentId: string
  score: number
  reason: string
  matchingGenres: string[]
}

export interface GetRecommendationsResponse {
  success: boolean
  recommendations: RecommendationItem[]
  errorMessage?: string
}

export function getRecommendations(limit: number = 10) {
  return apiGet<GetRecommendationsResponse>(
    `${API_ROUTES.recommendations}?limit=${limit}`,
  )
}
