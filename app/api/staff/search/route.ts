import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/prisma/prisma"
import { parseTicketQrPayload } from "@/lib/ticket"
import { logActivity } from "@/lib/activity-log"

export async function GET(req: Request) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id || session.user.role !== "STAFF") {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 })
  }

  const { searchParams } = new URL(req.url)
  const raw = (searchParams.get("code") || "").trim()
  if (!raw) {
    return NextResponse.json({ message: "Kode booking/tiket wajib diisi." }, { status: 400 })
  }

  const parsed = parseTicketQrPayload(raw)
  let bookingCode = parsed.bookingCode || ""
  if (!bookingCode && parsed.ticketCode?.startsWith("TKT-")) {
    const ticket = await prisma.ticket.findUnique({
      where: { ticketCode: parsed.ticketCode },
      select: { bookingCode: true },
    })
    bookingCode = ticket?.bookingCode || ""
  }
  if (!bookingCode) bookingCode = raw.toUpperCase()

  const booking = await prisma.booking.findUnique({
    where: { bookingCode },
    include: {
      schedule: {
        include: {
          staff: true,
        },
      },
    },
  })

  if (!booking) {
    return NextResponse.json({ message: "Booking/tiket tidak ditemukan." }, { status: 404 })
  }

  const assigned = booking.schedule.staff.some(
    (item) => item.staffId === session.user.id
  )
  if (!assigned) {
    return NextResponse.json(
      { message: "Anda tidak ditugaskan pada jadwal booking ini." },
      { status: 403 }
    )
  }

  await logActivity({
    userId: session.user.id,
    action: "SEARCH",
    description: `Mencari booking ${booking.bookingCode}.`,
  })

  return NextResponse.json({
    data: {
      bookingId: booking.id,
      bookingCode: booking.bookingCode,
      scheduleId: booking.scheduleId,
    },
  })
}
