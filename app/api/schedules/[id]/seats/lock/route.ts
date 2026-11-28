import { NextResponse } from "next/server"
import { prisma } from "@/prisma/prisma"
import { isPastBookingCutoff } from "@/lib/wita-date"
import {
  lockScheduleSeats,
  releaseSeatLock,
  releaseExpiredSeatLocks,
} from "@/lib/schedule-seat"

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const body = await req.json().catch(() => ({}))
  const seatIds = Array.isArray(body?.seatIds)
    ? body.seatIds.map(String).filter(Boolean)
    : []
  const existingToken =
    typeof body?.token === "string" && body.token.trim()
      ? body.token.trim()
      : undefined

  if (seatIds.length === 0) {
    return NextResponse.json({ message: "Pilih minimal satu kursi." }, { status: 400 })
  }

  await releaseExpiredSeatLocks()

  const schedule = await prisma.schedule.findUnique({
    where: { id },
    select: { id: true, availabilityStatus: true, isActive: true, departureTime: true },
  })

  if (!schedule) {
    return NextResponse.json({ message: "Jadwal tidak ditemukan." }, { status: 404 })
  }

  if (
    isPastBookingCutoff(schedule.departureTime) ||
    !schedule.isActive ||
    schedule.availabilityStatus !== "OPEN"
  ) {
    return NextResponse.json(
      { message: "Pemesanan ditutup pada hari keberangkatan. Silakan pilih jadwal mulai besok." },
      { status: 400 }
    )
  }

  try {
    const result = await lockScheduleSeats({
      scheduleId: id,
      seatIds,
      existingToken,
    })

    return NextResponse.json({
      message: "Kursi berhasil dikunci sementara.",
      data: {
        token: result.token,
        expiresAt: result.expiresAt,
        seats: result.seats.map((seat) => ({
          id: seat.id,
          name: seat.name,
          row: seat.row,
          column: seat.column,
          kind: seat.kind,
          status: seat.status,
        })),
      },
    })
  } catch (error: any) {
    return NextResponse.json(
      { message: error?.message || "Gagal mengunci kursi." },
      { status: 409 }
    )
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const body = await req.json().catch(() => ({}))
  const token = String(body?.token || "").trim()
  const seatIds = Array.isArray(body?.seatIds)
    ? body.seatIds.map(String).filter(Boolean)
    : undefined

  if (!token) {
    return NextResponse.json({ message: "Token lock tidak valid." }, { status: 400 })
  }

  const released = await releaseSeatLock({
    scheduleId: id,
    token,
    seatIds,
  })

  return NextResponse.json({
    message: released > 0 ? "Lock kursi dilepas." : "Tidak ada lock yang dilepas.",
  })
}
