export type ScheduleStatusMeta = {
  label: string
  className: string
}

export const SCHEDULE_STATUS_META: Record<string, ScheduleStatusMeta> = {
  OPEN: {
    label: "Dibuka",
    className: "border-green-200 bg-green-50 text-green-700",
  },
  CLOSED: {
    label: "Ditutup",
    className: "border-gray-200 bg-gray-100 text-gray-600",
  },
}

export const CLOSED_REASON_LABELS: Record<string, string> = {
  MANUAL: "Ditutup manual (legacy)",
  AUTO_CUTOFF: "Otomatis: cutoff",
  AUTO_SOLD_OUT: "Otomatis: kursi habis",
}

export function getScheduleStatusMeta(value?: string | null) {
  return (
    (value && SCHEDULE_STATUS_META[value]) || {
      label: value || "-",
      className: "border-gray-200 bg-gray-50 text-gray-600",
    }
  )
}


export function getClosedReasonLabel(value?: string | null) {
  return value ? CLOSED_REASON_LABELS[value] || value : null
}
