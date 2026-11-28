import { prisma } from "@/prisma/prisma"
import { HISTORY_ACTOR_SELECT } from "@/lib/history-select"
import { userActor } from "@/lib/audit-actor"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { NextResponse } from "next/server"
import { BookingStatus, ScheduleSeatStatus } from '@/lib/generated/prisma/client';
import {
  generateTicketsForBooking,
  markTicketsPaidForBooking,
} from "@/lib/ticket";
import { recordBookingHistory } from "@/lib/booking-history";
import { logActivity } from "@/lib/activity-log";
import {
  attachPreferencesToBooking,
  markSeatsBookedForBooking,
} from "@/lib/schedule-seat";
import {
  markBookingCancelled,
  paymentExpiresAt,
} from "@/lib/booking-state";
import { validateReasonForStatus } from "@/data/booking-reasons";

class TransitionError extends Error {
  code: number;

  constructor(code: number, message: string) {
    super(message);
    this.code = code;
  }
}

async function getBookingForOperator(bookingId: string) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      schedule: {
        include: { bus: true }
      }
    }
  })

  if (!booking) {
    return { booking: null, error: NextResponse.json({ message: "Booking not found" }, { status: 404 }) }
  }

  return { booking, error: null }
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 })
  }

  if (!["ADM", "OPT"].includes(String(session.user.role))) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 })
  }

  const { id } = await params

  const booking = await prisma.booking.findUnique({
    where: { id },
    include: {
      schedule: {
        include: {
          bus: true,
          departureCity: true,
          arrivalCity: true,
        },
      },
      passengers: { orderBy: { passengerIndex: "asc" } },
      seatPreferences: { orderBy: { passengerIndex: "asc" } },
      tickets: {
        include: {
          passenger: true,
          histories: { include: { actor: { select: HISTORY_ACTOR_SELECT } }, orderBy: { createdAt: "desc" } },
        },
        orderBy: { passengerIndex: "asc" },
      },
      histories: { include: { actor: { select: HISTORY_ACTOR_SELECT } }, orderBy: { createdAt: "desc" } },
    },
  })

  if (!booking) {
    return NextResponse.json({ message: "Booking not found" }, { status: 404 })
  }

  return NextResponse.json({ data: booking })
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 })
  }

  if (!["ADM", "OPT"].includes(String(session.user.role))) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 })
  }

  const body = await req.json();
  const { status, paymentMethod, paymentRef, notes, reasonCode, reasonNote } = body;
  const { id: bookingId } = await params;

  if (!bookingId || !status) {
    return NextResponse.json({ message: "Invalid data" }, { status: 400 })
  }

  if (
    status === BookingStatus.PAID &&
    paymentMethod &&
    !["QRIS", "CASH", "TRANSFER"].includes(String(paymentMethod).toUpperCase())
  ) {
    return NextResponse.json(
      { message: "Metode pembayaran hanya QRIS, CASH, atau TRANSFER." },
      { status: 400 }
    )
  }

  const allowedTargets: BookingStatus[] = [
    BookingStatus.CONFIRMED,
    BookingStatus.PENDING,
    BookingStatus.PAID,
    BookingStatus.CANCELLED,
  ];

  if (!allowedTargets.includes(status)) {
    return NextResponse.json(
      {
        message:
          "Status yang didukung hanya CONFIRMED, PENDING, PAID, dan CANCELLED. Gunakan endpoint refund untuk REFUND_*.",
      },
      { status: 400 }
    )
  }

  const { booking, error } = await getBookingForOperator(bookingId)
  if (error || !booking) return error

  const actor = userActor(session.user.id);

  try {
    if (status === BookingStatus.CANCELLED) {
      if (
        !([
          BookingStatus.WAITING,
          BookingStatus.CONFIRMED,
          BookingStatus.PENDING,
        ] as BookingStatus[]).includes(booking.status)
      ) {
        return NextResponse.json(
          {
            message:
              "Pembayaran sudah lunas. Gunakan refund, bukan pembatalan.",
          },
          { status: 400 }
        )
      }

      const validation = validateReasonForStatus(
        BookingStatus.CANCELLED,
        reasonCode,
        reasonNote
      );
      if (!validation.valid) {
        return NextResponse.json({ message: validation.message }, { status: 400 })
      }

      const cancelled = await markBookingCancelled(booking.id, {
        actor,
        reasonCode,
        reasonNote,
      })

      if (!cancelled) {
        return NextResponse.json(
          { message: `Booking berstatus ${booking.status} tidak dapat dibatalkan.` },
          { status: 400 }
        )
      }

      const updated = await prisma.booking.findUnique({ where: { id: booking.id } })

      await logActivity({
        userId: session.user.id,
        action: "STATUS_CHANGE",
        description: `Membatalkan booking ${booking.bookingCode}.`,
      })

      return NextResponse.json({
        message: "Booking berhasil dibatalkan.",
        data: updated,
      })
    }

    if (status === BookingStatus.CONFIRMED) {
      if (booking.status !== BookingStatus.WAITING) {
        return NextResponse.json(
          { message: `Booking berstatus ${booking.status} tidak dapat dikonfirmasi.` },
          { status: 400 }
        )
      }

      const result = await prisma.$transaction(async (tx) => {
        const current = await tx.booking.findUnique({
          where: { id: booking.id },
        })

        if (!current || current.status !== BookingStatus.WAITING) {
          throw new TransitionError(409, "Status booking berubah sebelum dikonfirmasi.")
        }

        const confirmedUpdate = await tx.booking.updateMany({
          where: { id: current.id, status: BookingStatus.WAITING },
          data: {
            status: BookingStatus.CONFIRMED,
            confirmedAt: new Date(),
            expiredAt: null,
            statusNote: null,
          },
        })

        if (confirmedUpdate.count === 0) {
          throw new TransitionError(409, "Booking sudah diproses oleh operator lain.")
        }

        try {
          await attachPreferencesToBooking({
            tx,
            bookingId: current.id,
            scheduleId: current.scheduleId,
            holdStatus: ScheduleSeatStatus.LOCKED,
            holdExpiresAt: paymentExpiresAt(),
            actor,
          })
        } catch (error: any) {
          throw new TransitionError(
            409,
            error?.message || "Kursi pilihan sudah tidak tersedia. Lakukan reassign atau cancel."
          )
        }

        await recordBookingHistory({
          bookingId: current.id,
          status: BookingStatus.CONFIRMED,
          action: "CONFIRMED",
          actor,
          notes: "Operator mengonfirmasi booking dan kursi dikunci.",
          txClient: tx,
        })

        const pending = await tx.booking.update({
          where: { id: current.id },
          data: {
            status: BookingStatus.PENDING,
            expiredAt: paymentExpiresAt(),
            statusNote: "Menunggu pembayaran QRIS statis.",
          },
        })

        await recordBookingHistory({
          bookingId: current.id,
          status: BookingStatus.PENDING,
          action: "PENDING",
          actor,
          notes: "Menunggu pembayaran QRIS statis.",
          reasonCode: "WAITING_QRIS_STATIC_PAYMENT",
          reasonNote: "Menunggu pembayaran QRIS statis.",
          txClient: tx,
        })

        return pending
      }, { timeout: 15000 })

      await logActivity({
        userId: session.user.id,
        action: "STATUS_CHANGE",
        description: `Mengonfirmasi booking ${booking.bookingCode}.`,
      })

      return NextResponse.json({
        message:
          "Booking dikonfirmasi dan kursi dikunci. Status sekarang menunggu pembayaran.",
        data: result,
      })
    }

    if (status === BookingStatus.PENDING) {
      if (booking.status === BookingStatus.PENDING) {
        return NextResponse.json({
          message: "Booking sudah berstatus PENDING.",
          data: booking,
        })
      }

      if (booking.status !== BookingStatus.CONFIRMED) {
        return NextResponse.json(
          { message: `Booking berstatus ${booking.status} tidak dapat diubah menjadi PENDING.` },
          { status: 400 }
        )
      }

      const validation = validateReasonForStatus(
        BookingStatus.PENDING,
        reasonCode,
        reasonNote
      )
      if (!validation.valid) {
        return NextResponse.json({ message: validation.message }, { status: 400 })
      }

      const updated = await prisma.booking.update({
        where: { id: booking.id },
        data: {
          status: BookingStatus.PENDING,
          expiredAt: paymentExpiresAt(),
          statusNote: reasonNote?.trim() || reasonCode,
        },
      })

      await recordBookingHistory({
        bookingId: booking.id,
        status: BookingStatus.PENDING,
        action: "PENDING",
        actor,
        notes: reasonNote?.trim() || "Menunggu pembayaran.",
        reasonCode,
        reasonNote,
      })

      await logActivity({
        userId: session.user.id,
        action: "STATUS_CHANGE",
        description: `Mengubah booking ${booking.bookingCode} menjadi menunggu pembayaran.`,
      })

      return NextResponse.json({
        message: "Booking berhasil diubah menjadi PENDING.",
        data: updated,
      })
    }

    // PAID
    const result = await prisma.$transaction(async (tx) => {
      const current = await tx.booking.findUnique({
        where: { id: booking.id },
      })

      if (!current) {
        throw new TransitionError(404, "Booking not found")
      }

      if (current.status === BookingStatus.PAID) {
        await generateTicketsForBooking({
          bookingId: current.id,
          actor,
          txClient: tx,
        })
        await markTicketsPaidForBooking({
          bookingId: current.id,
          actor,
          txClient: tx,
        })
        await markSeatsBookedForBooking(tx, current.id, actor)

        return {
          message: "Booking sudah berstatus PAID.",
          data: current,
        }
      }

      if (current.status !== BookingStatus.PENDING) {
        throw new TransitionError(
          400,
          `Booking berstatus ${current.status} tidak dapat diubah menjadi PAID.`
        )
      }

      try {
        await attachPreferencesToBooking({
          tx,
          bookingId: current.id,
          scheduleId: current.scheduleId,
          holdStatus: ScheduleSeatStatus.BOOKED,
          actor,
        })
      } catch (error: any) {
        throw new TransitionError(
          409,
          error?.message || "Kursi sudah tidak tersedia. Reassign kursi terlebih dahulu."
        )
      }

      const resolvedPaymentMethod =
        paymentMethod?.trim().toUpperCase() ||
        (current.paymentMethod === "QRIS_STATIC" ? "QRIS" : current.paymentMethod) ||
        "QRIS"

      const updated = await tx.booking.update({
        where: { id: current.id },
        data: {
          status: BookingStatus.PAID,
          paidAt: new Date(),
          expiredAt: null,
          paymentMethod: resolvedPaymentMethod,
          paymentRef: paymentRef?.trim() || current.paymentRef || null,
          notes: notes?.trim() || current.notes || null,
          statusNote: null,
        },
      })

      await recordBookingHistory({
        bookingId: updated.id,
        status: BookingStatus.PAID,
        action: "PAID",
        actor,
        notes: notes?.trim() || "Konfirmasi pembayaran manual oleh operator.",
        txClient: tx,
      })

      await generateTicketsForBooking({
        bookingId: updated.id,
        actor,
        txClient: tx,
      })

      await markTicketsPaidForBooking({
        bookingId: updated.id,
        actor,
        txClient: tx,
      })

      await markSeatsBookedForBooking(tx, updated.id, actor)

      return {
        message: "Booking berhasil dikonfirmasi sebagai PAID.",
        data: updated,
      }
    }, { timeout: 15000 })

    if (result?.data?.id) {
      await logActivity({
        userId: session.user.id,
        action: "PAYMENT",
        description: `Mengonfirmasi pembayaran booking ${result.data.bookingCode || result.data.id}.`,
      })
    }

    return NextResponse.json(result)
  } catch (error: any) {
    console.error("Gagal memperbarui booking:", error)
    return NextResponse.json(
      { message: error?.message || "Gagal memperbarui booking." },
      { status: error instanceof TransitionError ? error.code : 500 }
    )
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 })
  }

  if (!["ADM", "OPT"].includes(String(session.user.role))) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 })
  }

  const { id: bookingId } = await params

  if (!bookingId) {
    return NextResponse.json({ message: "Invalid data" }, { status: 400 })
  }

  const { booking, error } = await getBookingForOperator(bookingId)
  if (error || !booking) return error

  if (booking.status !== BookingStatus.WAITING) {
    return NextResponse.json(
      {
        message:
          "Hanya booking berstatus WAITING yang boleh dihapus. Gunakan pembatalan atau refund untuk status lain.",
      },
      { status: 400 }
    )
  }

  const deleted = await prisma.booking.deleteMany({
    where: { id: bookingId, status: BookingStatus.WAITING },
  })

  if (deleted.count === 0) {
    return NextResponse.json(
      { message: "Booking tidak lagi berstatus WAITING." },
      { status: 409 }
    )
  }

  await logActivity({
    userId: session.user.id,
    action: "DELETE",
    description: `Menghapus booking ${booking.bookingCode}.`,
  })

  return NextResponse.json({ message: "Booking WAITING berhasil dihapus." })
}
