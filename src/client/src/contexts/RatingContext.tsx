import * as React from "react"
import {
  getMyRating,
  getRatingCount,
  getRatingSummary,
  rateMovie as rateMovieRequest,
} from "@/api/ratings.api"
import type { Rating } from "@/types/rating"
import { useAuth } from "@/contexts/AuthContext"

interface RatingSummary {
  average: number
  count: number
  recommendationsCount: number
  recommendationPercentage: number
}

interface RatingContextState {
  ratings: Rating[]
  userRatings: Rating[]
  rateMovie: (movieId: number, value: number) => Promise<void>
  getUserRating: (movieId: number) => Rating | undefined
  getCommunityAverage: (movieId: number) => number
  getCommunityCount: (movieId: number) => number
  getRecommendationPercentage: (movieId: number) => number
  ensureMovieRatingData: (movieId: number) => Promise<void>
}

const RatingContext = React.createContext<RatingContextState | undefined>(undefined)

function toTimestamp(value: number | { low: number; high: number; unsigned: boolean } | undefined) {
  if (typeof value === "number") {
    return new Date(value).toISOString()
  }

  if (!value) {
    return new Date().toISOString()
  }

  const millis = value.high * 2 ** 32 + (value.low >>> 0)
  return new Date(millis).toISOString()
}

export function RatingProvider({ children }: { children: React.ReactNode }) {
  const { activeProfile } = useAuth()
  const [ratingsByMovieId, setRatingsByMovieId] = React.useState<Record<number, Rating>>({})
  const [summariesByMovieId, setSummariesByMovieId] = React.useState<Record<number, RatingSummary>>({})
  const loadingRef = React.useRef<Set<number>>(new Set())

  React.useEffect(() => {
    setRatingsByMovieId({})
  }, [activeProfile?.id])

  const ensureMovieRatingData = React.useCallback(
    async (movieId: number) => {
      if (loadingRef.current.has(movieId)) {
        return
      }

      loadingRef.current.add(movieId)

      try {
        const [summaryResponse, countResponse, myRatingResponse] = await Promise.all([
          getRatingSummary(movieId),
          getRatingCount(movieId),
          activeProfile ? getMyRating(movieId) : Promise.resolve(null),
        ])

        setSummariesByMovieId((current) => ({
          ...current,
          [movieId]: {
            average: summaryResponse.summary?.averageStars ?? 0,
            count: countResponse.count ?? summaryResponse.summary?.ratingsCount ?? 0,
            recommendationsCount:
              countResponse.recommendationsCount ?? summaryResponse.summary?.recommendationsCount ?? 0,
            recommendationPercentage:
              summaryResponse.summary?.recommendationPercentage ?? 0,
          },
        }))

        if (activeProfile) {
          const rating = myRatingResponse?.rating

          if (rating) {
            setRatingsByMovieId((current) => ({
              ...current,
              [movieId]: {
                profileId: rating.profileId,
                movieId,
                value: rating.stars,
                timestamp: toTimestamp(rating.updatedAt),
              },
            }))
          } else {
            setRatingsByMovieId((current) => {
              const next = { ...current }
              delete next[movieId]
              return next
            })
          }
        }
      } catch {
        // Leave previous cached values if the backend is temporarily unavailable.
      } finally {
        loadingRef.current.delete(movieId)
      }
    },
    [activeProfile]
  )

  const rateMovie = React.useCallback(
    async (movieId: number, value: number) => {
      if (!activeProfile) return

      const response = await rateMovieRequest(movieId, value)
      if (!response.success || !response.rating) {
        throw new Error(response.errorMessage || "No se pudo registrar la calificación")
      }

      const rating = response.rating

      setRatingsByMovieId((current) => ({
        ...current,
        [movieId]: {
          profileId: rating.profileId,
          movieId,
          value: rating.stars,
          timestamp: toTimestamp(rating.updatedAt),
        },
      }))

      await ensureMovieRatingData(movieId)
    },
    [activeProfile, ensureMovieRatingData]
  )

  const ratings = React.useMemo(() => Object.values(ratingsByMovieId), [ratingsByMovieId])

  const userRatings = React.useMemo(
    () =>
      activeProfile
        ? ratings.filter((rating) => rating.profileId === activeProfile.id)
        : [],
    [ratings, activeProfile]
  )

  const getUserRating = React.useCallback(
    (movieId: number) => ratingsByMovieId[movieId],
    [ratingsByMovieId]
  )

  const getCommunityAverage = React.useCallback(
    (movieId: number) => summariesByMovieId[movieId]?.average ?? 0,
    [summariesByMovieId]
  )

  const getCommunityCount = React.useCallback(
    (movieId: number) => summariesByMovieId[movieId]?.count ?? 0,
    [summariesByMovieId]
  )

  const getRecommendationPercentage = React.useCallback(
    (movieId: number) => summariesByMovieId[movieId]?.recommendationPercentage ?? 0,
    [summariesByMovieId]
  )

  const value = React.useMemo(
    () => ({
      ratings,
      userRatings,
      rateMovie,
      getUserRating,
      getCommunityAverage,
      getCommunityCount,
      getRecommendationPercentage,
      ensureMovieRatingData,
    }),
    [
      ratings,
      userRatings,
      rateMovie,
      getUserRating,
      getCommunityAverage,
      getCommunityCount,
      getRecommendationPercentage,
      ensureMovieRatingData,
    ]
  )

  return <RatingContext.Provider value={value}>{children}</RatingContext.Provider>
}

export function useRating() {
  const context = React.useContext(RatingContext)
  if (context === undefined) {
    throw new Error("useRating must be used within a RatingProvider")
  }
  return context
}
