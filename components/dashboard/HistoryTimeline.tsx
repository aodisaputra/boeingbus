import { Badge } from "@/components/shadcn/badge"
import { getRoleLabel } from "@/lib/role-labels"

export type HistoryTimelineItem = {
  id: string
  actionLabel: string
  createdAtLabel: string
  actorName: string
  actorTypeLabel: string
  actorTypeClassName: string
  actorRole?: string | null
  notes?: string | null
  badges?: { label: string; className: string }[]
  details?: { label: string; value: string }[]
}

export default function HistoryTimeline({
  items,
  emptyLabel = "Belum ada riwayat.",
}: {
  items: HistoryTimelineItem[]
  emptyLabel?: string
}) {
  if (items.length === 0) {
    return <p className="text-xs text-gray-400">{emptyLabel}</p>
  }

  return (
    <div className="mt-4 space-y-3">
      {items.map((item, index) => (
        <div key={item.id} className="relative flex gap-3">
          <div className="flex flex-col items-center">
            <span className="mt-1 flex h-2.5 w-2.5 shrink-0 rounded-full bg-green-600" />
            {index < items.length - 1 && (
              <span className="mt-1 h-full min-h-10 w-px bg-gray-200" />
            )}
          </div>
          <div className="min-w-0 flex-1 pb-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-gray-900">
                {item.actionLabel}
              </p>
              <p className="text-[10px] text-gray-400">
                {item.createdAtLabel}
              </p>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-gray-500">
              <span className="font-medium text-gray-700">{item.actorName}</span>
              <Badge variant="outline" className={item.actorTypeClassName}>
                {item.actorTypeLabel}
              </Badge>
              {item.actorRole && <span>· {getRoleLabel(item.actorRole)}</span>}
            </div>
            {item.badges && item.badges.length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {item.badges.map((badge) => (
                  <Badge key={`${item.id}-${badge.label}`} variant="outline" className={badge.className}>
                    {badge.label}
                  </Badge>
                ))}
              </div>
            )}
            {item.details?.map((detail) => (
              <p key={`${item.id}-${detail.label}`} className="mt-1.5 text-[11px] text-gray-500">
                {detail.label}: {detail.value}
              </p>
            ))}
            {item.notes && (
              <p className="mt-1 text-xs italic text-gray-500">{item.notes}</p>
            )}
          </div>
        </div>
      ))}
    </div>
  )
}
