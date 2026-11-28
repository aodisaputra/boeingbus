import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/prisma/prisma"
import { userActor } from "@/lib/audit-actor"
import { logActivity } from "@/lib/activity-log"
import { reassignWaitingBookingSeats } from "@/lib/schedule-seat"
import { BookingStatus } from "@/lib/generated/prisma/client"

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 })
  }

  if (!["ADM", "OPT"].includes(String(session.user.role))) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 })
  }

  const { id } = await params
  const body = await req.json().catch(() => ({}))
  const seatIds = Array.isArray(body?.seatIds)
    ? body.seatIds.map(String).filter(Boolean)
    : []

  const booking = await prisma.booking.findUnique({
    where: { id },
    select: {
      id: true,
      bookingCode: true,
      scheduleId: true,
      totalPeople: true,
      status: true,
    },
  })

  if (!booking) {
    return NextResponse.json({ message: "Booking tidak ditemukan." }, { status: 404 })
  }

  if (booking.status !== BookingStatus.WAITING) {
    return NextResponse.json(
      { message: "Reassign kursi hanya untuk booking WAITING." },
      { status: 400 }
    )
  }

  if (seatIds.length !== booking.totalPeople) {
    return NextResponse.json(
      { message: "Jumlah kursi harus sama dengan jumlah penumpang." },
      { status: 400 }
    )
  }

  try {
    const preferences = await prisma.$transaction((tx) =>
      reassignWaitingBookingSeats({
        tx,
        bookingId: booking.id,
        scheduleId: booking.scheduleId,
        seatIds,
        actor: userActor(session.user.id),
      })
    )

    await logActivity({
      userId: session.user.id,
      action: "UPDATE",
      description: `Reassign kursi booking ${booking.bookingCode}.`,
    })

    return NextResponse.json({
      message: "Kursi booking berhasil diperbarui.",
      data: preferences,
    })
  } catch (error: any) {
    return NextResponse.json(
      { message: error?.message || "Gagal reassign kursi." },
      { status: 409 }
    )
  }
}
