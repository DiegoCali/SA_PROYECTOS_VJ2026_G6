export interface WatchProgress {
  profileId: string
  movieId: string
  progress: number
  currentTimeMin: number
  season?: number
  episode?: number
  lastWatched: string
  completed: boolean
}
