import crypto from "crypto"
import { prisma } from "@/prisma/prisma"
import {
  HistoryAction,
  Prisma,
  ScheduleSeatStatus,
  SeatKind,
} from "@/lib/generated/prisma/client"
import { AuditActor, passengerActor, systemActor } from "./audit-actor";
import {
  generateDefaultSeatLayout,
  type SeatLayoutInput,
} from "./seat-layout"
import { resolveScheduleAvailability } from "./schedule-availability"
import { recordScheduleHistory } from "./schedule-history"

export const SEAT_LOCK_MINUTES = Number(
  process.env.SEAT_LOCK_MINUTES || 30
)

export function seatLockExpiresAt(now = new Date()) {
  return new Date(now.getTime() + SEAT_LOCK_MINUTES * 60 * 1000)
}

export async function snapshotSeatsForSchedule({
  scheduleId,
  busId,
  actor = systemActor(),
  txClient,
}: {
  scheduleId: string
  busId: string
  actor?: AuditActor
  txClient?: Prisma.TransactionClient
}) {
  const db = txClient || prisma
  const existing = await db.scheduleSeat.count({ where: { scheduleId } })
  if (existing > 0) return existing

  let busSeats = await db.busSeat.findMany({
    where: { busId },
    orderBy: [{ row: "asc" }, { column: "asc" }],
  })

  if (busSeats.length === 0) {
    const bus = await db.bus.findUnique({ where: { id: busId } })
    if (!bus) throw new Error("Bus tidak ditemukan untuk snapshot kursi.")

    const defaults = generateDefaultSeatLayout(bus.seat_capacity)
    await db.busSeat.createMany({
      data: defaults.map((seat) => ({
        busId,
        name: seat.name,
        row: seat.row,
        column: seat.column,
        kind: seat.kind as SeatKind,
      })),
    })
    busSeats = await db.busSeat.findMany({
      where: { busId },
      orderBy: [{ row: "asc" }, { column: "asc" }],
    })
  }

  await db.scheduleSeat.createMany({
    data: busSeats.map((seat) => ({
      scheduleId,
      name: seat.name,
      row: seat.row,
      column: seat.column,
      kind: seat.kind,
      status: ScheduleSeatStatus.AVAILABLE,
    })),
  })

  const passengerCount = busSeats.filter(
    (seat) => seat.kind === SeatKind.PASSENGER
  ).length

  await db.scheduleSeatHistory.create({
    data: {
      scheduleId,
      action: "SNAPSHOT_CREATED",
      actorId: actor.actorId,
      actorType: actor.actorType,
      notes: "Snapshot kursi dibuat dari konfigurasi bus.",
    },
  })

  await recomputeSeatAvailability(scheduleId, db)

  return passengerCount
}

export async function recomputeSeatAvailability(
  scheduleId: string,
  txClient?: Prisma.TransactionClient,
  _reopenIfAvailable = false
) {
  const db = txClient || prisma
  const available = await db.scheduleSeat.count({
    where: {
      scheduleId,
      kind: SeatKind.PASSENGER,
      status: ScheduleSeatStatus.AVAILABLE,
    },
  })

  const schedule = await db.schedule.findUnique({
    where: { id: scheduleId },
    select: {
      departureTime: true,
      availabilityStatus: true,
      isActive: true,
      closedReason: true,
    },
  })

  if (!schedule) return available

  const next = resolveScheduleAvailability({
    departureTime: schedule.departureTime,
    seatAvailable: available,
  })

  const statusChanged =
    schedule.availabilityStatus !== next.availabilityStatus ||
    schedule.isActive !== next.isActive ||
    schedule.closedReason !== next.closedReason

  await db.schedule.update({
    where: { id: scheduleId },
    data: {
      seat_available: available,
      ...next,
    },
  })

  if (statusChanged) {
    await recordScheduleHistory({
      scheduleId,
      action: HistoryAction.AVAILABILITY_CHANGED,
      actor: systemActor(),
      notes: "Status jadwal disinkronkan otomatis setelah perubahan kursi.",
      availabilityStatus: next.availabilityStatus,
      txClient,
    })
  }

  return available
}

export async function releaseExpiredSeatLocks() {
  const now = new Date()
  const expired = await prisma.scheduleSeat.findMany({
    where: {
      status: ScheduleSeatStatus.LOCKED,
      bookingId: null,
      lockExpiresAt: { lte: now },
    },
    select: { scheduleId: true },
  })
  const scheduleIds = Array.from(new Set(expired.map((seat) => seat.scheduleId)))

  const result = await prisma.scheduleSeat.updateMany({
    where: {
      status: ScheduleSeatStatus.LOCKED,
      bookingId: null,
      lockExpiresAt: { lte: now },
    },
    data: {
      status: ScheduleSeatStatus.AVAILABLE,
      lockToken: null,
      lockExpiresAt: null,
    },
  })

  for (const scheduleId of scheduleIds) {
    await recomputeSeatAvailability(scheduleId, undefined, true)
  }

  return result
}

export async function lockScheduleSeats({
  scheduleId,
  seatIds,
  existingToken,
  actor = passengerActor(),
}: {
  scheduleId: string
  seatIds: string[]
  existingToken?: string
  actor?: AuditActor
}) {
  if (seatIds.length === 0) {
    throw new Error("Pilih minimal satu kursi.")
  }

  return prisma.$transaction(async (tx) => {
    await tx.scheduleSeat.updateMany({
      where: {
        scheduleId,
        status: ScheduleSeatStatus.LOCKED,
        bookingId: null,
        lockExpiresAt: { lte: new Date() },
      },
      data: {
        status: ScheduleSeatStatus.AVAILABLE,
        lockToken: null,
        lockExpiresAt: null,
      },
    })

    const seats = await tx.scheduleSeat.findMany({
      where: {
        id: { in: seatIds },
        scheduleId,
        kind: SeatKind.PASSENGER,
      },
      orderBy: [{ row: "asc" }, { column: "asc" }],
    })

    if (seats.length !== seatIds.length) {
      throw new Error("Sebagian kursi tidak ditemukan pada jadwal ini.")
    }

    if (
      existingToken &&
      seats.every(
        (seat) =>
          seat.status === ScheduleSeatStatus.LOCKED &&
          seat.lockToken === existingToken &&
          seat.bookingId === null
      )
    ) {
      const expiresAt = seatLockExpiresAt()
      await tx.scheduleSeat.updateMany({
        where: { id: { in: seatIds }, lockToken: existingToken },
        data: { lockExpiresAt: expiresAt },
      })
      await recomputeSeatAvailability(scheduleId, tx)
      return { token: existingToken, expiresAt, seats }
    }

    const token = crypto.randomUUID()
    const expiresAt = seatLockExpiresAt()
    const updated = await tx.scheduleSeat.updateMany({
      where: {
        id: { in: seatIds },
        scheduleId,
        kind: SeatKind.PASSENGER,
        status: ScheduleSeatStatus.AVAILABLE,
        bookingId: null,
      },
      data: {
        status: ScheduleSeatStatus.LOCKED,
        lockToken: token,
        lockExpiresAt: expiresAt,
      },
    })

    if (updated.count !== seatIds.length) {
      throw new Error(
        "Sebagian kursi baru saja dipilih pengguna lain. Silakan pilih kursi lain."
      )
    }

    for (const seat of seats) {
      await tx.scheduleSeatHistory.create({
        data: {
          scheduleId,
          scheduleSeatId: seat.id,
          action: "SEAT_LOCKED",
          status: ScheduleSeatStatus.LOCKED,
          actorId: actor.actorId,
          actorType: actor.actorType,
          notes: `Kursi ${seat.name} dikunci sementara.`,
        },
      })
    }

    await recomputeSeatAvailability(scheduleId, tx)

    return { token, expiresAt, seats }
  })
}

export async function releaseSeatLock({
  scheduleId,
  token,
  seatIds,
  actor = passengerActor(),
}: {
  scheduleId: string
  token: string
  seatIds?: string[]
  actor?: AuditActor
}) {
  const seats = await prisma.scheduleSeat.findMany({
    where: {
      scheduleId,
      lockToken: token,
      bookingId: null,
      ...(seatIds?.length ? { id: { in: seatIds } } : {}),
    },
  })

  if (seats.length === 0) return 0

  const released = await prisma.scheduleSeat.updateMany({
    where: {
      id: { in: seats.map((seat) => seat.id) },
      lockToken: token,
      bookingId: null,
    },
    data: {
      status: ScheduleSeatStatus.AVAILABLE,
      lockToken: null,
      lockExpiresAt: null,
    },
  })

  for (const seat of seats) {
    await prisma.scheduleSeatHistory.create({
      data: {
        scheduleId,
        scheduleSeatId: seat.id,
        action: "SEAT_RELEASED",
        status: ScheduleSeatStatus.AVAILABLE,
        actorId: actor.actorId,
        actorType: actor.actorType,
        notes: `Lock kursi ${seat.name} dilepas.`,
      },
    })
  }

  await recomputeSeatAvailability(scheduleId, undefined, true)

  return released.count
}

export async function attachSeatsToBooking({
  tx,
  bookingId,
  scheduleId,
  seatIds,
  lockToken,
  holdStatus,
  holdExpiresAt,
  actor = systemActor(),
}: {
  tx: Prisma.TransactionClient
  bookingId: string
  scheduleId: string
  seatIds: string[]
  lockToken?: string
  holdStatus: ScheduleSeatStatus
  holdExpiresAt?: Date
  actor?: AuditActor
}) {
  if (seatIds.length === 0) {
    throw new Error("Kursi wajib dipilih.")
  }

  const seats = await tx.scheduleSeat.findMany({
    where: {
      id: { in: seatIds },
      scheduleId,
      kind: SeatKind.PASSENGER,
    },
  })

  if (seats.length !== seatIds.length) {
    throw new Error("Sebagian kursi tidak ditemukan pada jadwal ini.")
  }

  for (const seatId of seatIds) {
    const seat = seats.find((item) => item.id === seatId)
    if (!seat) throw new Error("Kursi tidak ditemukan.")

    if (lockToken) {
      if (
        seat.status !== ScheduleSeatStatus.LOCKED ||
        seat.lockToken !== lockToken ||
        seat.bookingId !== null ||
        !seat.lockExpiresAt ||
        seat.lockExpiresAt.getTime() <= Date.now()
      ) {
        throw new Error("Lock kursi sudah kedaluwarsa. Silakan pilih kursi ulang.")
      }
    } else if (
      seat.status !== ScheduleSeatStatus.AVAILABLE ||
      seat.bookingId !== null
    ) {
      throw new Error(`Kursi ${seat.name} tidak tersedia.`)
    }

    await tx.scheduleSeat.update({
      where: { id: seat.id },
      data: {
        status: holdStatus,
        bookingId,
        lockToken: null,
        lockExpiresAt:
          holdStatus === ScheduleSeatStatus.LOCKED
            ? holdExpiresAt || null
            : null,
      },
    })

    await tx.scheduleSeatHistory.create({
      data: {
        scheduleId,
        scheduleSeatId: seat.id,
        action:
          holdStatus === ScheduleSeatStatus.BOOKED
            ? "SEAT_BOOKED"
            : "SEAT_LOCKED",
        status: holdStatus,
        actorId: actor.actorId,
        actorType: actor.actorType,
        bookingId,
        notes:
          holdStatus === ScheduleSeatStatus.BOOKED
            ? `Kursi ${seat.name} dibooked.`
            : `Kursi ${seat.name} ditahan untuk booking.`,
      },
    })
  }

  await recomputeSeatAvailability(scheduleId, tx)

  return seatIds.map((seatId) => seats.find((seat) => seat.id === seatId)!)
}

export async function markSeatsBookedForBooking(
  tx: Prisma.TransactionClient,
  bookingId: string,
  actor = systemActor()
) {
  const seats = await tx.scheduleSeat.findMany({ where: { bookingId } })
  if (seats.length === 0) return 0

  await tx.scheduleSeat.updateMany({
    where: { bookingId, status: ScheduleSeatStatus.LOCKED },
    data: { status: ScheduleSeatStatus.BOOKED, lockExpiresAt: null },
  })

  for (const seat of seats) {
    await tx.scheduleSeatHistory.create({
      data: {
        scheduleId: seat.scheduleId,
        scheduleSeatId: seat.id,
        action: "SEAT_BOOKED",
        status: ScheduleSeatStatus.BOOKED,
        actorId: actor.actorId,
        actorType: actor.actorType,
        bookingId,
        notes: `Kursi ${seat.name} menjadi BOOKED setelah pembayaran.`,
      },
    })
  }

  const scheduleIds = Array.from(new Set(seats.map((seat) => seat.scheduleId)))
  for (const scheduleId of scheduleIds) {
    await recomputeSeatAvailability(scheduleId, tx)
  }

  return seats.length
}

export async function releaseSeatsForBookingSeat(
  tx: Prisma.TransactionClient,
  bookingId: string,
  actor = systemActor()
) {
  const seats = await tx.scheduleSeat.findMany({ where: { bookingId } })
  if (seats.length === 0) return 0

  await tx.ticket.updateMany({
    where: { bookingId },
    data: { scheduleSeatId: null },
  })

  await tx.scheduleSeat.updateMany({
    where: { bookingId },
    data: {
      status: ScheduleSeatStatus.AVAILABLE,
      bookingId: null,
      lockToken: null,
      lockExpiresAt: null,
    },
  })

  for (const seat of seats) {
    await tx.scheduleSeatHistory.create({
      data: {
        scheduleId: seat.scheduleId,
        scheduleSeatId: seat.id,
        action: "SEAT_RELEASED",
        status: ScheduleSeatStatus.AVAILABLE,
        actorId: actor.actorId,
        actorType: actor.actorType,
        bookingId,
        notes: `Kursi ${seat.name} dilepas.`,
      },
    })
  }

  const scheduleIds = Array.from(new Set(seats.map((seat) => seat.scheduleId)))
  for (const scheduleId of scheduleIds) {
    await recomputeSeatAvailability(scheduleId, tx, true)
  }

  return seats.length
}

export async function releaseSeatForTicketSeat(
  tx: Prisma.TransactionClient,
  ticketId: string,
  actor = systemActor(),
  notes = "Kursi dilepas karena refund."
) {
  const ticket = await tx.ticket.findUnique({
    where: { id: ticketId },
    include: { scheduleSeat: true },
  })

  if (!ticket?.scheduleSeatId || !ticket.scheduleSeat) return false

  const seat = ticket.scheduleSeat

  await tx.ticket.update({
    where: { id: ticket.id },
    data: { scheduleSeatId: null },
  })

  await tx.scheduleSeat.update({
    where: { id: seat.id },
    data: {
      status: ScheduleSeatStatus.AVAILABLE,
      bookingId: null,
      lockToken: null,
      lockExpiresAt: null,
    },
  })

  await tx.scheduleSeatHistory.create({
    data: {
      scheduleId: seat.scheduleId,
      scheduleSeatId: seat.id,
      action: "SEAT_RELEASED",
      status: ScheduleSeatStatus.AVAILABLE,
      actorId: actor.actorId,
      actorType: actor.actorType,
      bookingId: ticket.bookingId,
      notes: `${notes} Kursi ${seat.name}.`,
    },
  })

  await recomputeSeatAvailability(seat.scheduleId, tx, true)

  return true
}

export async function createSeatPreferencesForBooking({
  tx,
  bookingId,
  scheduleId,
  seatIds,
  lockToken,
  actor = passengerActor(),
}: {
  tx: Prisma.TransactionClient
  bookingId: string
  scheduleId: string
  seatIds: string[]
  lockToken?: string
  actor?: AuditActor
}) {
  if (seatIds.length === 0) throw new Error("Kursi wajib dipilih.")

  const seats = await tx.scheduleSeat.findMany({
    where: {
      id: { in: seatIds },
      scheduleId,
      kind: SeatKind.PASSENGER,
    },
  })

  if (seats.length !== seatIds.length) {
    throw new Error("Sebagian kursi tidak ditemukan pada jadwal ini.")
  }

  for (const seatId of seatIds) {
    const seat = seats.find((item) => item.id === seatId)
    if (!seat) throw new Error("Kursi tidak ditemukan.")

    const ownedByLock = lockToken && seat.lockToken === lockToken
    const available = seat.status === ScheduleSeatStatus.AVAILABLE

    if (!available && !ownedByLock) {
      throw new Error(`Kursi ${seat.name} sudah dipilih pengguna lain.`)
    }
  }

  if (lockToken) {
    await tx.scheduleSeat.updateMany({
      where: { id: { in: seatIds }, lockToken },
      data: {
        status: ScheduleSeatStatus.AVAILABLE,
        lockToken: null,
        lockExpiresAt: null,
      },
    })
  }

  for (let index = 0; index < seatIds.length; index += 1) {
    const seat = seats.find((item) => item.id === seatIds[index])!
    await tx.bookingSeatPreference.create({
      data: {
        bookingId,
        passengerIndex: index + 1,
        scheduleSeatId: seat.id,
        seatName: seat.name,
      },
    })
    await tx.scheduleSeatHistory.create({
      data: {
        scheduleId,
        scheduleSeatId: seat.id,
        action: "SEAT_PREFERENCE_SAVED",
        status: ScheduleSeatStatus.AVAILABLE,
        actorId: actor.actorId,
        actorType: actor.actorType,
        bookingId,
        notes: `Preferensi kursi ${seat.name} disimpan tanpa lock.`,
      },
    })
  }

  await recomputeSeatAvailability(scheduleId, tx, true)

  return seatIds.map((seatId) => seats.find((seat) => seat.id === seatId)!)
}

export async function attachPreferencesToBooking({
  tx,
  bookingId,
  scheduleId,
  holdStatus,
  holdExpiresAt,
  actor = systemActor(),
}: {
  tx: Prisma.TransactionClient
  bookingId: string
  scheduleId: string
  holdStatus: ScheduleSeatStatus
  holdExpiresAt?: Date
  actor?: AuditActor
}) {
  const preferences = await tx.bookingSeatPreference.findMany({
    where: { bookingId },
    orderBy: { passengerIndex: "asc" },
  })

  if (preferences.length === 0) {
    const existing = await tx.scheduleSeat.findMany({ where: { bookingId } })
    if (existing.length > 0) return existing
    throw new Error("Booking tidak memiliki pilihan kursi.")
  }

  const seats = await tx.scheduleSeat.findMany({
    where: {
      id: { in: preferences.map((preference) => preference.scheduleSeatId) },
      scheduleId,
    },
  })

  for (const preference of preferences) {
    const seat = seats.find((item) => item.id === preference.scheduleSeatId)
    if (!seat) throw new Error(`Kursi ${preference.seatName} tidak ditemukan.`)

    const heldByBooking = seat.bookingId === bookingId
    const available = seat.status === ScheduleSeatStatus.AVAILABLE
    if (!heldByBooking && !available) {
      throw new Error(
        `Kursi ${seat.name} sudah dipesan pengguna lain. Pilih kursi pengganti.`
      )
    }
  }

  for (const preference of preferences) {
    const seat = seats.find((item) => item.id === preference.scheduleSeatId)!

    await tx.scheduleSeat.update({
      where: { id: seat.id },
      data: {
        status: holdStatus,
        bookingId,
        lockToken: null,
        lockExpiresAt:
          holdStatus === ScheduleSeatStatus.LOCKED
            ? holdExpiresAt || null
            : null,
      },
    })

    await tx.scheduleSeatHistory.create({
      data: {
        scheduleId,
        scheduleSeatId: seat.id,
        action:
          holdStatus === ScheduleSeatStatus.BOOKED
            ? "SEAT_BOOKED"
            : "SEAT_LOCKED",
        status: holdStatus,
        actorId: actor.actorId,
        actorType: actor.actorType,
        bookingId,
        notes:
          holdStatus === ScheduleSeatStatus.BOOKED
            ? `Kursi ${seat.name} dibooked.`
            : `Kursi ${seat.name} dikunci 30 menit.`,
      },
    })
  }

  for (const preference of preferences) {
    const seat = seats.find((item) => item.id === preference.scheduleSeatId)!
    await tx.ticket.updateMany({
      where: {
        bookingId,
        passengerIndex: preference.passengerIndex,
      },
      data: {
        scheduleSeatId: seat.id,
        seatName: seat.name,
      },
    })
  }

  await recomputeSeatAvailability(scheduleId, tx, holdStatus !== ScheduleSeatStatus.BOOKED)

  return preferences.map((preference) =>
    seats.find((seat) => seat.id === preference.scheduleSeatId)!
  )
}

export async function reassignWaitingBookingSeats({
  tx,
  bookingId,
  scheduleId,
  seatIds,
  actor = systemActor(),
}: {
  tx: Prisma.TransactionClient
  bookingId: string
  scheduleId: string
  seatIds: string[]
  actor?: AuditActor
}) {
  if (seatIds.length === 0) throw new Error("Pilih kursi pengganti.")

  const seats = await tx.scheduleSeat.findMany({
    where: {
      id: { in: seatIds },
      scheduleId,
      kind: SeatKind.PASSENGER,
    },
  })

  if (seats.length !== seatIds.length) {
    throw new Error("Sebagian kursi tidak ditemukan.")
  }

  for (const seat of seats) {
    if (
      seat.status !== ScheduleSeatStatus.AVAILABLE &&
      seat.bookingId !== bookingId
    ) {
      throw new Error(`Kursi ${seat.name} tidak tersedia.`)
    }
  }

  await tx.bookingSeatPreference.deleteMany({ where: { bookingId } })

  for (let index = 0; index < seatIds.length; index += 1) {
    const seat = seats.find((item) => item.id === seatIds[index])!
    await tx.bookingSeatPreference.create({
      data: {
        bookingId,
        passengerIndex: index + 1,
        scheduleSeatId: seat.id,
        seatName: seat.name,
      },
    })
    await tx.scheduleSeatHistory.create({
      data: {
        scheduleId,
        scheduleSeatId: seat.id,
        action: "SEAT_REASSIGNED",
        status: ScheduleSeatStatus.AVAILABLE,
        actorId: actor.actorId,
        actorType: actor.actorType,
        bookingId,
        notes: `Kursi ${seat.name} dipilih ulang untuk booking WAITING.`,
      },
    })
  }

  const preferences = await tx.bookingSeatPreference.findMany({
    where: { bookingId },
    orderBy: { passengerIndex: "asc" },
  })

  for (const preference of preferences) {
    await tx.ticket.updateMany({
      where: { bookingId, passengerIndex: preference.passengerIndex },
      data: {
        seatName: preference.seatName,
        scheduleSeatId: null,
      },
    })
  }

  await recomputeSeatAvailability(scheduleId, tx, true)

  return preferences
}

export async function ensureBusSeatLayout(busId: string) {
  const count = await prisma.busSeat.count({ where: { busId } })
  if (count > 0) return count

  const bus = await prisma.bus.findUnique({ where: { id: busId } })
  if (!bus) throw new Error("Bus tidak ditemukan.")

  const seats = generateDefaultSeatLayout(bus.seat_capacity)
  await prisma.busSeat.createMany({
    data: seats.map((seat) => ({
      busId,
      name: seat.name,
      row: seat.row,
      column: seat.column,
      kind: seat.kind as SeatKind,
    })),
  })

  return seats.filter((seat) => seat.kind === "PASSENGER").length
}

export function seatLockIsActive(
  seat: { status: ScheduleSeatStatus; lockExpiresAt: Date | null; bookingId: string | null }
) {
  if (seat.status !== ScheduleSeatStatus.LOCKED) return false
  if (seat.bookingId) return true
  return Boolean(seat.lockExpiresAt && seat.lockExpiresAt.getTime() > Date.now())
}

export function seatKindFromInput(input: string | null | undefined): SeatKind {
  return input === "DRIVER" ? SeatKind.DRIVER : SeatKind.PASSENGER
}

export type SeatDefinition = SeatLayoutInput
