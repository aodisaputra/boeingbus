import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/prisma/prisma"
import { HISTORY_ACTOR_SELECT } from "@/lib/history-select"
import { logActivity } from "@/lib/activity-log"
import { getVerificationWindow } from "@/lib/ticket"

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id || session.user.role !== "STAFF") {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 })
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
          staff: {
            include: {
              staff: { select: { id: true, name: true, fullName: true } },
              assignedBy: { select: { id: true, name: true, fullName: true } },
            },
          },
          seats: {
            orderBy: [{ row: "asc" }, { column: "asc" }],
            select: {
              id: true,
              name: true,
              row: true,
              column: true,
              kind: true,
              status: true,
              lockExpiresAt: true,
            },
          },
        },
      },
      passengers: { orderBy: { passengerIndex: "asc" } },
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
      { message: "Anda tidak ditugaskan pada jadwal booking ini." },
      { status: 403 }
    )
  }

  await logActivity({
    userId: session.user.id,
    action: "VIEW",
    description: `Melihat detail booking ${booking.bookingCode}.`,
  })

  const now = new Date()
  const window = getVerificationWindow(
    booking.schedule.departureTime,
    booking.schedule.arrivalTime
  )
  const verificationState =
    now >= booking.schedule.arrivalTime
      ? "closed"
      : now < window.opensAt
        ? "not_open"
        : "open"

  const tickets = booking.tickets.map((ticket) => {
    const expired =
      ticket.status === "EXPIRED" ||
      (ticket.expiredAt && ticket.expiredAt.getTime() <= now.getTime()) ||
      booking.schedule.arrivalTime.getTime() <= now.getTime()
    const used = ticket.status === "USED"

    let canVerify = true
    let message = "Siap diverifikasi."
    let tone = "green"

    if (booking.status !== "PAID") {
      canVerify = false
      message = "Booking belum berstatus PAID."
      tone = "gray"
    } else if (ticket.paymentStatus !== "PAID") {
      canVerify = false
      message = "Pembayaran tiket belum lunas."
      tone = "gray"
    } else if (used) {
      canVerify = false
      message = "Tiket telah digunakan dan tidak dapat diverifikasi."
      tone = "orange"
    } else if (expired) {
      canVerify = false
      message = "Tiket telah kedaluwarsa dan tidak dapat diverifikasi."
      tone = "gray"
    } else if (verificationState === "not_open") {
      canVerify = false
      message = "Mode verifikasi belum dibuka."
      tone = "amber"
    } else if (verificationState === "closed") {
      canVerify = false
      message = "Mode verifikasi sudah ditutup."
      tone = "gray"
    } else if (ticket.status !== "ISSUED") {
      canVerify = false
      message = `Tiket berstatus ${ticket.status} dan tidak dapat diverifikasi.`
      tone = "gray"
    }

    return {
      ...ticket,
      eligibility: { canVerify, message, tone },
    }
  })

  return NextResponse.json({
    data: {
      ...booking,
      tickets,
      verificationWindow: {
        opensAt: window.opensAt.toISOString(),
        closesAt: window.closesAt.toISOString(),
        isOpen: now >= window.opensAt && now <= window.closesAt,
      },
      verificationState,
    },
  })
}
