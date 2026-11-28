import { prisma } from "@/prisma/prisma"
import {
  HistoryAction,
  ScheduleAvailability,
  ScheduleClosedReason,
} from "@/lib/generated/prisma/client"
import { isPastBookingCutoff } from "@/lib/wita-date"
import { recordScheduleHistory } from "./schedule-history"
import { systemActor } from "./audit-actor"

export type ScheduleAvailabilityState = {
  isActive: boolean
  availabilityStatus: ScheduleAvailability
  closedReason: ScheduleClosedReason | null
}

export function resolveScheduleAvailability({
  departureTime,
  seatAvailable,
  now = new Date(),
}: {
  departureTime: Date | string
  seatAvailable: number
  now?: Date
}): ScheduleAvailabilityState {
  if (isPastBookingCutoff(departureTime, now)) {
    return {
      isActive: false,
      availabilityStatus: ScheduleAvailability.CLOSED,
      closedReason: ScheduleClosedReason.AUTO_CUTOFF,
    }
  }

  if (seatAvailable <= 0) {
    return {
      isActive: false,
      availabilityStatus: ScheduleAvailability.CLOSED,
      closedReason: ScheduleClosedReason.AUTO_SOLD_OUT,
    }
  }

  return {
    isActive: true,
    availabilityStatus: ScheduleAvailability.OPEN,
    closedReason: null,
  }
}

function availabilityNotes(state: ScheduleAvailabilityState) {
  if (state.availabilityStatus === ScheduleAvailability.OPEN) {
    return "Jadwal dibuka otomatis karena kursi tersedia dan belum melewati cutoff."
  }

  if (state.closedReason === ScheduleClosedReason.AUTO_CUTOFF) {
    return "Jadwal ditutup otomatis karena melewati cutoff hari keberangkatan."
  }

  return "Jadwal ditutup otomatis karena kursi habis."
}

export async function syncScheduleAvailability(scheduleId?: string) {
  const now = new Date()
  const candidates = await prisma.schedule.findMany({
    where: {
      ...(scheduleId ? { id: scheduleId } : {}),
      OR: [
        { availabilityStatus: ScheduleAvailability.OPEN },
        {
          availabilityStatus: ScheduleAvailability.CLOSED,
          seat_available: { gt: 0 },
        },
      ],
    },
    select: {
      id: true,
      departureTime: true,
      seat_available: true,
      availabilityStatus: true,
      isActive: true,
      closedReason: true,
    },
  })

  let updated = 0

  for (const schedule of candidates) {
    const next = resolveScheduleAvailability({
      departureTime: schedule.departureTime,
      seatAvailable: schedule.seat_available,
      now,
    })

    if (
      schedule.availabilityStatus === next.availabilityStatus &&
      schedule.isActive === next.isActive &&
      schedule.closedReason === next.closedReason
    ) {
      continue
    }

    await prisma.$transaction(async (tx) => {
      const result = await tx.schedule.updateMany({
        where: {
          id: schedule.id,
          availabilityStatus: schedule.availabilityStatus,
          closedReason: schedule.closedReason,
        },
        data: next,
      })

      if (result.count === 0) return

      await recordScheduleHistory({
        scheduleId: schedule.id,
        action: HistoryAction.AVAILABILITY_CHANGED,
        actor: systemActor(),
        notes: availabilityNotes(next),
        availabilityStatus: next.availabilityStatus,
        txClient: tx,
      })

      updated += 1
    })
  }

  return updated
}

export function canModifySchedule(departureTime: Date | string) {
  return !isPastBookingCutoff(departureTime)
}
