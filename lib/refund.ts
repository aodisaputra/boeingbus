import { prisma } from "@/prisma/prisma"
import {
  BookingStatus,
  TicketPaymentStatus,
  TicketStatus,
} from "@/lib/generated/prisma/client"
import { AuditActor, systemActor } from "./audit-actor"
import { validateReasonForStatus } from "@/data/booking-reasons"
import { recordBookingHistory } from "./booking-history"
import { releaseSeatsForBooking } from "./booking-state"

export type RefundActionResult = {
  code: number
  message: string
  data?: unknown
}

export async function refundBooking({
  bookingId,
  reasonCode,
  reasonNote,
  actor = systemActor(),
  allowedStatuses,
  skipReasonValidation = false,
}: {
  bookingId: string
  reasonCode: string
  reasonNote?: string | null
  actor?: AuditActor
  allowedStatuses?: BookingStatus[]
  skipReasonValidation?: boolean
}): Promise<RefundActionResult> {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      schedule: true,
      tickets: { orderBy: { passengerIndex: "asc" } },
    },
  })

  if (!booking) {
    return { code: 404, message: "Booking tidak ditemukan." }
  }

  if (
    !([BookingStatus.PAID] as BookingStatus[]).includes(
      booking.status
    )
  ) {
    return {
      code: 400,
      message: "Refund hanya dapat dilakukan untuk booking yang sudah lunas.",
      data: booking,
    }
  }

  const validation = validateReasonForStatus(
    BookingStatus.REFUNDED,
    reasonCode,
    reasonNote
  )
  if (!validation.valid) {
    return {
      code: 400,
      message: validation.message || "Alasan refund tidak valid.",
    }
  }

  if (booking.tickets.length === 0) {
    return {
      code: 400,
      message: "Booking tidak memiliki tiket untuk direfund.",
      data: booking,
    }
  }

  const now = new Date()

  const data = await prisma.$transaction(async (tx) => {
    await releaseSeatsForBooking(tx, booking)

    for (const ticket of booking.tickets) {
      if (ticket.paymentStatus === TicketPaymentStatus.REFUNDED) continue

      await tx.ticket.update({
        where: { id: ticket.id },
        data: {
          paymentStatus: TicketPaymentStatus.REFUNDED,
          status: TicketStatus.EXPIRED,
          expiredAt: now,
        },
      })

      await tx.ticketHistory.create({
        data: {
          ticketId: ticket.id,
          status: TicketStatus.EXPIRED,
          action: "REFUNDED",
          actorId: actor.actorId,
          actorType: actor.actorType,
          notes: reasonNote || "Tiket direfund.",
        },
      })
    }

    const updated = await tx.booking.update({
      where: { id: booking.id },
      data: {
        status: BookingStatus.REFUNDED,
        expiredAt: null,
        refundedAt: now,
        refundReason: reasonNote || reasonCode,
        refundReasonCode: reasonCode,
        refundReasonNote: reasonNote || null,
      },
      include: { tickets: true },
    })

    await recordBookingHistory({
      bookingId: booking.id,
      status: BookingStatus.REFUNDED,
      action: "REFUNDED",
      actor,
      notes: reasonNote || "Refund seluruh booking diproses.",
      reasonCode,
      reasonNote,
      txClient: tx,
    })

    return updated
  })

  return {
    code: 200,
    message: "Refund berhasil diproses untuk seluruh tiket.",
    data,
  }
}
