import { ChevronDown, Check } from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Button } from "@/components/ui/button"
import { GENRE_LABELS, type Genre } from "@/types/movie"
import { cn } from "@/lib/utils"

interface SortOption {
  value: string
  label: string
}

interface ContentFiltersBarProps {
  genreFilter: string
  setGenreFilter: (g: string) => void
  sortBy: string
  setSortBy: (s: string) => void
  genres: Genre[]
  sortOptions: SortOption[]
}

export default function ContentFiltersBar({
  genreFilter,
  setGenreFilter,
  sortBy,
  setSortBy,
  genres,
  sortOptions,
}: ContentFiltersBarProps) {
  const activeGenreLabel = genreFilter
    ? GENRE_LABELS[genreFilter as Genre]
    : "Género"
  const activeSortLabel =
    sortOptions.find((o) => o.value === sortBy)?.label ?? "Ordenar"

  return (
    <div className="mb-8 flex gap-2">
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button
            variant="outline"
            className={cn(
              "gap-2",
              genreFilter && "border-primary text-primary"
            )}
          >
            {activeGenreLabel}
            <ChevronDown className="h-4 w-4 opacity-60" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          className="w-44 rounded-xl border border-border bg-card shadow-md before:hidden"
        >
          <DropdownMenuItem
            onClick={() => setGenreFilter("")}
            className="gap-2 rounded-lg"
          >
            <Check
              className={cn(
                "h-4 w-4",
                genreFilter === "" ? "opacity-100" : "opacity-0"
              )}
            />
            Todos
          </DropdownMenuItem>
          {genres.map((genre) => (
            <DropdownMenuItem
              key={genre}
              onClick={() => setGenreFilter(genre)}
              className="gap-2 rounded-lg"
            >
              <Check
                className={cn(
                  "h-4 w-4",
                  genreFilter === genre ? "opacity-100" : "opacity-0"
                )}
              />
              {GENRE_LABELS[genre]}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" className="gap-2">
            {activeSortLabel}
            <ChevronDown className="h-4 w-4 opacity-60" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          className="w-44 rounded-xl border border-border bg-card shadow-md before:hidden"
        >
          {sortOptions.map((opt) => (
            <DropdownMenuItem
              key={opt.value}
              onClick={() => setSortBy(opt.value)}
              className="gap-2 rounded-lg"
            >
              <Check
                className={cn(
                  "h-4 w-4",
                  sortBy === opt.value ? "opacity-100" : "opacity-0"
                )}
              />
              {opt.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
