import type { ActorType } from "@/lib/generated/prisma/client"

export const HISTORY_ACTION_LABELS: Record<string, string> = {
  CREATED: "Dibuat",
  UPDATED: "Diperbarui",
  CONFIRMED: "Dikonfirmasi",
  PENDING: "Menunggu Pembayaran",
  PAID: "Pembayaran Lunas",
  CANCELLED: "Dibatalkan",
  EXPIRED: "Kedaluwarsa",
  VERIFIED: "Diverifikasi",
  REFUNDED: "Dana Dikembalikan",
  RESCHEDULED: "Dijadwalkan Ulang",
  STAFF_ASSIGNED: "Kernet Ditugaskan",
  AVAILABILITY_CHANGED: "Status Jadwal Diubah",
  TRIP_STATUS_CHANGED: "Status Perjalanan Diubah",
  SNAPSHOT_CREATED: "Snapshot Kursi Dibuat",
  SEAT_LOCKED: "Kursi Dikunci",
  SEAT_BOOKED: "Kursi Dibooking",
  SEAT_RELEASED: "Kursi Dilepas",
  SEAT_PREFERENCE_SAVED: "Preferensi Kursi Disimpan",
  SEAT_REASSIGNED: "Kursi Dialihkan",
}

export const ACTOR_TYPE_LABELS: Record<string, string> = {
  USER: "Aktor",
  SYSTEM: "Sistem",
  PASSENGER: "Penumpang",
  GATEWAY: "Gateway",
}

export const ACTOR_TYPE_BADGES: Record<string, string> = {
  USER: "border-green-200 bg-green-50 text-green-700",
  SYSTEM: "border-gray-200 bg-gray-100 text-gray-600",
  PASSENGER: "border-blue-200 bg-blue-50 text-blue-700",
  GATEWAY: "border-violet-200 bg-violet-50 text-violet-700",
}

export function getHistoryActionLabel(action: string) {
  return HISTORY_ACTION_LABELS[action] || action
}

export function getActorTypeLabel(actorType?: string | null) {
  return (actorType && ACTOR_TYPE_LABELS[actorType]) || "Sistem"
}

export function getActorTypeBadge(actorType?: string | null) {
  return (
    (actorType && ACTOR_TYPE_BADGES[actorType]) ||
    "border-gray-200 bg-gray-100 text-gray-600"
  )
}

export function getActorName(
  actor:
    | {
        name?: string | null
        fullName?: string | null
        email?: string | null
      }
    | null
    | undefined,
  actorType?: ActorType | string | null
) {
  if (actorType === "USER") {
    return actor?.fullName || actor?.name || actor?.email || "Aktor"
  }
  if (actorType === "PASSENGER") return "Penumpang"
  if (actorType === "GATEWAY") return "Gateway Midtrans"
  return "Sistem"
}
