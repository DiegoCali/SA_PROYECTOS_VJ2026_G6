import * as React from "react"
import type { Rating } from "@/types/rating"
import { useAuth } from "@/contexts/AuthContext"
import { STORAGE_KEYS } from "@/lib/storage"

interface RatingContextState {
  ratings: Rating[]
  userRatings: Rating[]
  rateMovie: (movieId: number, value: number) => void
  getUserRating: (movieId: number) => Rating | undefined
  getCommunityAverage: (movieId: number) => number
  getCommunityCount: (movieId: number) => number
}

const RatingContext = React.createContext<RatingContextState | undefined>(
  undefined
)

const RATINGS_KEY = STORAGE_KEYS.RATINGS

function generateCommunityRatings(): Rating[] {
  const ratings: Rating[] = []
  const movieIds = Array.from({ length: 16 }, (_, i) => i + 1)
  const profileIds = [
    "community-1",
    "community-2",
    "community-3",
    "community-4",
    "community-5",
  ]

  for (const movieId of movieIds) {
    const numRatings = Math.floor(Math.random() * 4) + 2
    const shuffled = [...profileIds].sort(() => Math.random() - 0.5)
    for (let i = 0; i < numRatings && i < shuffled.length; i++) {
      ratings.push({
        profileId: shuffled[i],
        movieId,
        value: Math.floor(Math.random() * 3) + 3,
        timestamp: new Date(
          Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000
        ).toISOString(),
      })
    }
  }
  return ratings
}

function loadRatings(): Rating[] {
  try {
    const stored = localStorage.getItem(RATINGS_KEY)
    if (stored) {
      const parsed = JSON.parse(stored) as Rating[]
      if (parsed.length > 0) return parsed
    }
  } catch {
    // ignore
  }
  const community = generateCommunityRatings()
  localStorage.setItem(RATINGS_KEY, JSON.stringify(community))
  return community
}

function saveRatings(ratings: Rating[]) {
  localStorage.setItem(RATINGS_KEY, JSON.stringify(ratings))
}

export function RatingProvider({ children }: { children: React.ReactNode }) {
  const { activeProfile } = useAuth()
  const [ratings, setRatings] = React.useState<Rating[]>(loadRatings)

  React.useEffect(() => {
    saveRatings(ratings)
  }, [ratings])

  const userRatings = React.useMemo(
    () =>
      activeProfile
        ? ratings.filter((r) => r.profileId === activeProfile.id)
        : [],
    [ratings, activeProfile]
  )

  const rateMovie = React.useCallback(
    (movieId: number, value: number) => {
      if (!activeProfile) return
      setRatings((prev) => {
        const existing = prev.findIndex(
          (r) => r.profileId === activeProfile.id && r.movieId === movieId
        )
        const newRating: Rating = {
          profileId: activeProfile.id,
          movieId,
          value,
          timestamp: new Date().toISOString(),
        }
        if (existing >= 0) {
          const updated = [...prev]
          updated[existing] = newRating
          return updated
        }
        return [...prev, newRating]
      })
    },
    [activeProfile]
  )

  const getUserRating = React.useCallback(
    (movieId: number) => {
      if (!activeProfile) return undefined
      return ratings.find(
        (r) => r.profileId === activeProfile.id && r.movieId === movieId
      )
    },
    [ratings, activeProfile]
  )

  const getCommunityAverage = React.useCallback(
    (movieId: number) => {
      const movieRatings = ratings.filter((r) => r.movieId === movieId)
      if (movieRatings.length === 0) return 0
      const sum = movieRatings.reduce((acc, r) => acc + r.value, 0)
      return Math.round((sum / movieRatings.length) * 10) / 10
    },
    [ratings]
  )

  const getCommunityCount = React.useCallback(
    (movieId: number) => {
      return ratings.filter((r) => r.movieId === movieId).length
    },
    [ratings]
  )

  const value = React.useMemo(
    () => ({
      ratings,
      userRatings,
      rateMovie,
      getUserRating,
      getCommunityAverage,
      getCommunityCount,
    }),
    [
      ratings,
      userRatings,
      rateMovie,
      getUserRating,
      getCommunityAverage,
      getCommunityCount,
    ]
  )

  return (
    <RatingContext.Provider value={value}>{children}</RatingContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useRating() {
  const context = React.useContext(RatingContext)
  if (context === undefined) {
    throw new Error("useRating must be used within a RatingProvider")
  }
  return context
}
