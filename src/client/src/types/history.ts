export interface WatchProgress {
  profileId: string
  movieId: string
  progress: number
  currentTimeSec: number
  duracionTotalSec: number
  currentTimeMin: number
  season?: number
  episode?: number
  lastWatched: string
  completed: boolean
}
