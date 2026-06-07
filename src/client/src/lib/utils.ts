import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import type { Movie } from "@/types/movie"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function getEpisodesForSeason(
  season: number,
  movie: Pick<Movie, "episodes" | "seasons">
): number[] {
  const total = movie.episodes ?? 10
  const seasons = movie.seasons ?? 1
  const base = Math.floor(total / seasons)
  const rem = total % seasons
  const count = season <= rem ? base + 1 : base
  const start = (season - 1) * base + Math.min(season - 1, rem) + 1
  return Array.from({ length: count }, (_, i) => start + i)
}
