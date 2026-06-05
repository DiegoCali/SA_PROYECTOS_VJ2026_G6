export interface WatchProgress {
  profileId: string
  movieId: number
  progress: number
  currentTimeMin: number
  season?: number
  episode?: number
  lastWatched: string
  completed: boolean
}
