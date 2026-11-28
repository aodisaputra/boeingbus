import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/prisma/prisma"
import { userActor } from "@/lib/audit-actor"
import {
  BookingStatus,
  TicketPaymentStatus,
  TicketStatus,
} from "@/lib/generated/prisma/client"
import {
  getVerificationWindow,
  verifyTicketAtomic,
} from "@/lib/ticket"
import { recordBookingHistory } from "@/lib/booking-history"
import { logActivity } from "@/lib/activity-log"

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id || session.user.role !== "STAFF") {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 })
  }

  const { id } = await params
  const body = await req.json().catch(() => ({}))
  const ticketIds: string[] = Array.isArray(body?.ticketIds)
    ? body.ticketIds.map(String)
    : []
  const markAll = body?.markAll === true

  const booking = await prisma.booking.findUnique({
    where: { id },
    include: {
      schedule: true,
      tickets: { orderBy: { passengerIndex: "asc" } },
    },
  })

  if (!booking) {
    return NextResponse.json({ message: "Booking tidak ditemukan." }, { status: 404 })
  }

  const assignment = await prisma.scheduleStaff.findUnique({
    where: {
      scheduleId_staffId: {
        scheduleId: booking.scheduleId,
        staffId: session.user.id,
      },
    },
  })
  if (!assignment) {
    return NextResponse.json(
      { message: "Anda tidak ditugaskan pada jadwal ini." },
      { status: 403 }
    )
  }

  if (booking.status !== BookingStatus.PAID) {
    return NextResponse.json(
      { message: "Hanya booking lunas yang dapat diverifikasi." },
      { status: 400 }
    )
  }

  const now = new Date()
  const { opensAt, closesAt } = getVerificationWindow(
    booking.schedule.departureTime,
    booking.schedule.arrivalTime
  )

  if (now < opensAt) {
    return NextResponse.json(
      { message: "Verifikasi dibuka 1 jam sebelum keberangkatan." },
      { status: 400 }
    )
  }

  let tickets = booking.tickets.filter(
    (ticket) =>
      ticket.paymentStatus === TicketPaymentStatus.PAID &&
      ticket.status === TicketStatus.ISSUED
  )

  if (!markAll) {
    if (ticketIds.length === 0) {
      return NextResponse.json(
        { message: "Pilih penumpang yang akan diverifikasi." },
        { status: 400 }
      )
    }
    tickets = tickets.filter((ticket) => ticketIds.includes(ticket.id))
  }

  if (tickets.length === 0) {
    return NextResponse.json(
      { message: "Tidak ada tiket yang dapat diverifikasi." },
      { status: 400 }
    )
  }

  const actor = userActor(session.user.id)
  const results = []
  for (const ticket of tickets) {
    results.push(
      await verifyTicketAtomic({
        ticketCode: ticket.ticketCode,
        actor,
        notes: `Verifikasi oleh ${session.user.name || session.user.email}.`,
      })
    )
  }

  const successCount = results.filter((result) => result.success).length
  const failed = results.filter((result) => !result.success)

  if (successCount > 0) {
    await recordBookingHistory({
      bookingId: booking.id,
      status: BookingStatus.PAID,
      action: "VERIFIED",
      actor,
      notes: `${successCount} tiket diverifikasi kernet.`,
    })

    await logActivity({
      userId: session.user.id,
      action: "VERIFY",
      description: `Verifikasi ${successCount} tiket untuk ${booking.bookingCode}.`,
    })
  }

  return NextResponse.json({
    success: failed.length === 0,
    message:
      failed.length === 0
        ? `${successCount} tiket berhasil diverifikasi.`
        : `${successCount} tiket berhasil, ${failed.length} gagal diverifikasi.`,
    results,
  })
}
