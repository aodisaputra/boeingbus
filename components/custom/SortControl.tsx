"use client"

import { ArrowDown, ArrowUp } from "lucide-react"
import type { SortDir } from "@/lib/sort"
import { Button } from "@/components/shadcn/button"

export default function SortControl({
  label,
  direction,
  ascLabel,
  descLabel,
  onChange,
}: {
  label: string
  direction: SortDir
  ascLabel: string
  descLabel: string
  onChange: (direction: SortDir) => void
}) {
  const Icon = direction === "asc" ? ArrowUp : ArrowDown
  const directionLabel = direction === "asc" ? ascLabel : descLabel
  const nextDirection = direction === "asc" ? "desc" : "asc"

  return (
    <Button
      type="button"
      variant="outline"
      className="h-10 min-w-0 max-w-[260px] shrink justify-start gap-1.5 px-3 text-xs"
      aria-label={`Urutkan ${label}: ${directionLabel}. Klik untuk ${nextDirection === "asc" ? ascLabel : descLabel}`}
      title={`Urutkan ${label}: ${directionLabel}`}
      onClick={() => onChange(nextDirection)}
    >
      <Icon className="h-4 w-4 shrink-0 text-green-700" />
      <span className="hidden shrink-0 text-gray-500 sm:inline">Urutkan:</span>
      <span className="min-w-0 truncate font-semibold text-gray-800">{label}</span>
      <span className="shrink-0 text-[10px] font-semibold text-green-700">
        · {directionLabel}
      </span>
    </Button>
  )
}
