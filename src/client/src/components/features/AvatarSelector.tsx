import {
  PROFILE_AVATARS,
  getColorForName,
  getInitialLetter,
} from "@/types/auth"

interface AvatarSelectorProps {
  value: string
  onChange: (avatar: string) => void
  name: string
  size?: "sm" | "md" | "lg"
  maxAvatars?: number
}

const sizeClasses = {
  sm: {
    btn: "h-9 w-9 rounded",
    initial: "text-sm font-bold",
    ringOffset: "ring-offset-1",
  },
  md: {
    btn: "h-10 w-10 rounded-lg",
    initial: "text-lg font-bold",
    ringOffset: "ring-offset-2 ring-offset-background",
  },
  lg: {
    btn: "h-12 w-12 rounded-lg",
    initial: "text-lg font-bold",
    ringOffset: "ring-offset-2 ring-offset-background",
  },
}

export default function AvatarSelector({
  value,
  onChange,
  name,
  size = "md",
  maxAvatars,
}: AvatarSelectorProps) {
  const { btn, initial, ringOffset } = sizeClasses[size]
  const avatars =
    maxAvatars != null ? PROFILE_AVATARS.slice(0, maxAvatars) : PROFILE_AVATARS

  return (
    <div className="flex flex-wrap gap-2">
      {name.trim() && (
        <button
          onClick={() => onChange("")}
          className={`flex items-center justify-center overflow-hidden text-white transition-all ${btn} ${initial} ${getColorForName(name)} ${
            value === "" ? `ring-2 ring-primary ${ringOffset}` : ""
          }`}
        >
          {getInitialLetter(name)}
        </button>
      )}
      {avatars.map((av: string) => (
        <button
          key={av}
          onClick={() => onChange(av)}
          className={`flex items-center justify-center overflow-hidden transition-all ${btn} ${
            value === av ? `ring-2 ring-primary ${ringOffset}` : ""
          }`}
        >
          <img src={av} alt="Avatar" className="h-full w-full object-cover" />
        </button>
      ))}
    </div>
  )
}
