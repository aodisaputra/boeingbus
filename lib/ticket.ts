import crypto from "crypto"
import QRCode from "qrcode"
import { prisma } from "@/prisma/prisma"
import { AuditActor, systemActor } from "./audit-actor"
import {
  BookingStatus,
  Prisma,
  TicketPaymentStatus,
  TicketStatus,
} from "@/lib/generated/prisma/client"

const VERIFICATION_OPENS_BEFORE_MS = 60 * 60 * 1000

const TICKET_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"

function ticketCodeSegment(length = 4) {
  return Array.from(
    { length },
    () => TICKET_CODE_ALPHABET[crypto.randomInt(0, TICKET_CODE_ALPHABET.length)]
  ).join("")
}

export function generateTicketCode(): string {
  return `TKT-${ticketCodeSegment()}-${ticketCodeSegment()}`
}

export async function generateTicketQrDataUrl(qrString: string): Promise<string> {
  try {
    return await QRCode.toDataURL(qrString, {
      margin: 1,
      width: 300,
      errorCorrectionLevel: "M",
      color: { dark: "#09090b", light: "#ffffff" },
    })
  } catch (err) {
    console.error("Gagal menghasilkan gambar QR untuk tiket:", err)
    return `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(qrString)}`
  }
}

export function createQrPayload(ticketCode: string, bookingCode: string): string {
  return JSON.stringify({
    ticketCode,
    bookingCode,
    type: "BOEINGBUS_TICKET",
  })
}

export function parseTicketQrPayload(raw: string): {
  ticketCode?: string
  bookingCode?: string
} {
  const trimmed = raw.trim()
  try {
    const parsed = JSON.parse(trimmed)
    if (parsed && typeof parsed === "object") {
      return {
        ticketCode: parsed.ticketCode || parsed.code,
        bookingCode: parsed.bookingCode,
      }
    }
  } catch {
    if (trimmed.startsWith("TKT-")) {
      const parts = trimmed.split("-")
      if (parts.length >= 4) {
        return {
          ticketCode: trimmed,
          bookingCode: `${parts[1]}-${parts[2]}`,
        }
      }
      return { ticketCode: trimmed }
    }
  }
  return { ticketCode: trimmed }
}

export function getVerificationWindow(departureTime: Date, arrivalTime: Date) {
  return {
    opensAt: new Date(departureTime.getTime() - VERIFICATION_OPENS_BEFORE_MS),
    closesAt: arrivalTime,
  }
}

function isPaidBookingStatus(status: BookingStatus) {
  return status === BookingStatus.PAID
}

export async function generateTicketsForBooking({
  bookingId,
  actor = systemActor(),
  seatAssignments,
  txClient,
}: {
  bookingId: string
  actor?: AuditActor
  seatAssignments?: { scheduleSeatId?: string | null; seatName: string }[]
  txClient?: Prisma.TransactionClient
}) {
  const db = txClient || prisma

  const booking = await db.booking.findUnique({
    where: { id: bookingId },
    include: {
      tickets: true,
      passengers: { orderBy: { passengerIndex: "asc" } },
      schedule: true,
    },
  })

  if (!booking) {
    throw new Error(`Booking dengan ID ${bookingId} tidak ditemukan.`)
  }

  if (booking.passengers.length === 0) {
    const fallbackCount = Math.max(booking.totalPeople || 1, 1)
    for (let index = 1; index <= fallbackCount; index += 1) {
      const legacyTicket = booking.tickets.find(
        (item) => (item.passengerIndex || 1) === index
      )
      await db.passenger.create({
        data: {
          bookingId: booking.id,
          passengerIndex: index,
          name: legacyTicket?.passengerName || booking.name || `Penumpang ${index}`,
          phoneNumber: index === 1 ? booking.phoneNumber || null : null,
        },
      })
    }
  }

  const passengers = await db.passenger.findMany({
    where: { bookingId: booking.id },
    orderBy: { passengerIndex: "asc" },
  })
  const tickets = await db.ticket.findMany({ where: { bookingId: booking.id } })
  const paymentStatus = isPaidBookingStatus(booking.status)
    ? TicketPaymentStatus.PAID
    : TicketPaymentStatus.UNPAID

  for (const passenger of passengers) {
    const assignment = seatAssignments?.[passenger.passengerIndex - 1]
    const existing =
      tickets.find((ticket) => ticket.passengerId === passenger.id) ||
      tickets.find(
        (ticket) =>
          !ticket.passengerId &&
          (ticket.passengerIndex || 1) === passenger.passengerIndex
      )

    if (existing) {
      await db.ticket.update({
        where: { id: existing.id },
        data: {
          passengerId: passenger.id,
          passengerName: passenger.name,
          price: existing.price || booking.schedule.price,
          paymentStatus:
            existing.paymentStatus === TicketPaymentStatus.UNPAID
              ? paymentStatus
              : existing.paymentStatus,
          expiredAt: booking.schedule.arrivalTime,
          ...(assignment
            ? {
                scheduleSeatId: assignment.scheduleSeatId,
                seatName: assignment.seatName,
              }
            : {}),
        },
      })
      continue
    }

    let finalTicketCode = ""
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const candidate = generateTicketCode()
      const existing = await db.ticket.findUnique({
        where: { ticketCode: candidate },
        select: { id: true },
      })
      if (!existing) {
        finalTicketCode = candidate
        break
      }
    }
    if (!finalTicketCode) {
      throw new Error("Gagal membuat kode tiket unik. Silakan coba lagi.")
    }
    const qrCode = await generateTicketQrDataUrl(
      createQrPayload(finalTicketCode, booking.bookingCode)
    )

    const ticket = await db.ticket.create({
      data: {
        ticketCode: finalTicketCode,
        bookingCode: booking.bookingCode,
        passengerIndex: passenger.passengerIndex,
        passengerName: passenger.name,
        passengerId: passenger.id,
        price: booking.schedule.price,
        qrCode,
        status: TicketStatus.ISSUED,
        expiredAt: booking.schedule.arrivalTime,
        paymentStatus,
        scheduleSeatId: assignment?.scheduleSeatId || null,
        seatName: assignment?.seatName || null,
        bookingId: booking.id,
      },
    })

    await db.ticketHistory.create({
      data: {
        ticketId: ticket.id,
        status: TicketStatus.ISSUED,
        action: "CREATED",
        actorId: actor.actorId,
        actorType: actor.actorType,
        notes: `Tiket diterbitkan untuk ${passenger.name}.`,
      },
    })
  }

  return db.ticket.findMany({
    where: { bookingId: booking.id },
    include: { passenger: true, histories: { orderBy: { createdAt: "desc" } } },
    orderBy: { passengerIndex: "asc" },
  })
}

export async function markTicketsPaidForBooking({
  bookingId,
  actor = systemActor(),
  txClient,
}: {
  bookingId: string
  actor?: AuditActor
  txClient?: Prisma.TransactionClient
}) {
  const db = txClient || prisma
  const tickets = await db.ticket.findMany({
    where: {
      bookingId,
      paymentStatus: { not: TicketPaymentStatus.REFUNDED },
    },
  })

  if (tickets.length > 0) {
    await db.ticket.updateMany({
      where: {
        bookingId,
        paymentStatus: { not: TicketPaymentStatus.REFUNDED },
      },
      data: { paymentStatus: TicketPaymentStatus.PAID },
    })
  }

  return tickets.length
}

export async function validateTicket({
  ticketCode,
  bookingCode,
}: {
  ticketCode: string
  bookingCode?: string
}) {
  const ticket = await prisma.ticket.findUnique({
    where: { ticketCode },
    include: {
      passenger: true,
      booking: { include: { schedule: true } },
      histories: { orderBy: { createdAt: "desc" } },
    },
  })

  if (!ticket) {
    return { valid: false, canVerify: false, message: "Tiket tidak ditemukan.", ticket: null }
  }

  if (bookingCode && ticket.booking.bookingCode !== bookingCode) {
    return {
      valid: false,
      canVerify: false,
      message: "Kode booking tidak cocok dengan tiket.",
      ticket,
    }
  }

  if (ticket.paymentStatus !== TicketPaymentStatus.PAID) {
    return { valid: false, canVerify: false, message: "Tiket belum lunas.", ticket }
  }

  if (ticket.booking.status !== BookingStatus.PAID) {
    return {
      valid: false,
      canVerify: false,
      message: "Pemesanan tidak aktif untuk verifikasi.",
      ticket,
    }
  }

  if (ticket.status === TicketStatus.USED) {
    return { valid: false, canVerify: false, message: "Tiket sudah digunakan.", ticket }
  }

  if (ticket.status === TicketStatus.EXPIRED) {
    return { valid: false, canVerify: false, message: "Tiket sudah kedaluwarsa.", ticket }
  }

  const now = new Date()
  const { opensAt, closesAt } = getVerificationWindow(
    ticket.booking.schedule.departureTime,
    ticket.booking.schedule.arrivalTime
  )

  if (now < opensAt) {
    return {
      valid: true,
      canVerify: false,
      message: `Verifikasi dibuka mulai ${opensAt.toLocaleString("id-ID")} WITA.`,
      ticket,
    }
  }

  if (now > closesAt) {
    return {
      valid: false,
      canVerify: false,
      message: "Waktu verifikasi telah berakhir.",
      ticket,
    }
  }

  return { valid: true, canVerify: true, message: "Tiket siap diverifikasi.", ticket }
}

export async function verifyTicketAtomic({
  ticketCode,
  actor = systemActor(),
  notes,
}: {
  ticketCode: string
  actor?: AuditActor
  notes?: string
}) {
  return prisma.$transaction(async (tx) => {
    const ticket = await tx.ticket.findUnique({
      where: { ticketCode },
      include: {
        passenger: true,
        booking: { include: { schedule: true } },
      },
    })

    if (!ticket) {
      return { success: false, code: 404, message: "Tiket tidak ditemukan." }
    }

    if (ticket.paymentStatus !== TicketPaymentStatus.PAID) {
      return { success: false, code: 400, message: "Tiket belum lunas.", data: ticket }
    }

    if (ticket.booking.status !== BookingStatus.PAID) {
      return {
        success: false,
        code: 400,
        message: "Pemesanan tidak aktif untuk verifikasi.",
        data: ticket,
      }
    }

    if (ticket.status === TicketStatus.USED) {
      return { success: false, code: 409, message: "Tiket sudah digunakan.", data: ticket }
    }

    if (ticket.status === TicketStatus.EXPIRED) {
      return { success: false, code: 400, message: "Tiket sudah kedaluwarsa.", data: ticket }
    }

    const now = new Date()
    const { opensAt, closesAt } = getVerificationWindow(
      ticket.booking.schedule.departureTime,
      ticket.booking.schedule.arrivalTime
    )

    if (now < opensAt) {
      return {
        success: false,
        code: 400,
        message: "Verifikasi belum dibuka. Dibuka 1 jam sebelum keberangkatan.",
        data: ticket,
      }
    }

    if (now > closesAt) {
      await tx.ticket.update({
        where: { id: ticket.id },
        data: { status: TicketStatus.EXPIRED, expiredAt: now },
      })
      await tx.ticketHistory.create({
        data: {
          ticketId: ticket.id,
          status: TicketStatus.EXPIRED,
          action: "EXPIRED",
          actorId: actor.actorId,
          actorType: actor.actorType,
          notes: "Tiket kedaluwarsa setelah waktu kedatangan.",
        },
      })
      return {
        success: false,
        code: 400,
        message: "Waktu verifikasi telah berakhir.",
        data: ticket,
      }
    }

    const updated = await tx.ticket.updateMany({
      where: { id: ticket.id, status: TicketStatus.ISSUED },
      data: { status: TicketStatus.USED, usedAt: now },
    })

    if (updated.count === 0) {
      return {
        success: false,
        code: 409,
        message: "Tiket sudah diproses oleh permintaan lain.",
      }
    }

    await tx.ticketHistory.create({
      data: {
        ticketId: ticket.id,
        status: TicketStatus.USED,
        action: "VERIFIED",
        actorId: actor.actorId,
        actorType: actor.actorType,
        notes: notes || `Verifikasi tiket ${ticket.ticketCode}.`,
      },
    })

    const finalized = await tx.ticket.findUnique({
      where: { id: ticket.id },
      include: {
        passenger: true,
        booking: { include: { schedule: true } },
        histories: { orderBy: { createdAt: "desc" } },
      },
    })

    return {
      success: true,
      code: 200,
      message: `Verifikasi tiket ${ticket.ticketCode} berhasil.`,
      data: finalized,
    }
  })
}

export async function expireTicketsByArrival(bookingId?: string) {
  const now = new Date()
  const tickets = await prisma.ticket.findMany({
    where: {
      status: TicketStatus.ISSUED,
      ...(bookingId ? { bookingId } : {}),
      OR: [
        { expiredAt: { lte: now } },
        {
          expiredAt: null,
          booking: { schedule: { arrivalTime: { lt: now } } },
        },
      ],
    },
    select: {
      id: true,
      expiredAt: true,
      booking: { select: { schedule: { select: { arrivalTime: true } } } },
    },
  })

  for (const ticket of tickets) {
    await prisma.ticket.update({
      where: { id: ticket.id },
      data: {
        status: TicketStatus.EXPIRED,
        expiredAt: ticket.expiredAt || ticket.booking.schedule.arrivalTime,
      },
    })
    await prisma.ticketHistory.create({
      data: {
        ticketId: ticket.id,
        status: TicketStatus.EXPIRED,
        action: "EXPIRED",
        actorType: "SYSTEM",
        notes: "Tiket otomatis kedaluwarsa setelah waktu kedatangan.",
      },
    })
  }

  return tickets.length
}

export async function cancelTicketsForBooking({
  bookingId,
  actor = systemActor(),
  reason = "Pemesanan dibatalkan",
  txClient,
}: {
  bookingId: string
  actor?: AuditActor
  reason?: string
  txClient?: Prisma.TransactionClient
}) {
  const db = txClient || prisma
  const tickets = await db.ticket.findMany({
    where: { bookingId, status: { not: TicketStatus.EXPIRED } },
  })

  for (const ticket of tickets) {
    await db.ticket.update({
      where: { id: ticket.id },
      data: { status: TicketStatus.EXPIRED, expiredAt: new Date() },
    })
    await db.ticketHistory.create({
      data: {
        ticketId: ticket.id,
        status: TicketStatus.EXPIRED,
        action: "CANCELLED",
        actorId: actor.actorId,
        actorType: actor.actorType,
        notes: reason,
      },
    })
  }

  return tickets.length
}

export async function getBookingTicketSummary(bookingId: string) {
  const tickets = await prisma.ticket.findMany({ where: { bookingId } })
  return {
    total: tickets.length,
    paid: tickets.filter((t) => t.paymentStatus === TicketPaymentStatus.PAID).length,
    refunded: tickets.filter((t) => t.paymentStatus === TicketPaymentStatus.REFUNDED).length,
    used: tickets.filter((t) => t.status === TicketStatus.USED).length,
    expired: tickets.filter((t) => t.status === TicketStatus.EXPIRED).length,
  }
}
