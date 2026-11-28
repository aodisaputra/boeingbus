import { Badge } from "@/components/shadcn/badge"
import { cn } from "@/lib/utils"

export default function ScheduleDiscountBadge({
  percent,
  className,
}: {
  percent?: number | null
  className?: string
}) {
  if (!percent || percent <= 0) return null

  return (
    <Badge
      variant="outline"
      aria-label={`Diskon ${percent}%`}
      className={cn(
        "border-orange-200 bg-orange-50 text-orange-700",
        className
      )}
    >
      -{percent}%
    </Badge>
  )
}
