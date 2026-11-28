import { NextResponse } from "next/server"
import { prisma } from "@/prisma/prisma"
import { releaseExpiredSeatLocks } from "@/lib/schedule-seat"

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  await releaseExpiredSeatLocks()

  const schedule = await prisma.schedule.findUnique({
    where: { id },
    select: {
      id: true,
      departureTime: true,
      arrivalTime: true,
      price: true,
      seat_available: true,
      availabilityStatus: true,
      bus: { select: { id: true, name: true, seat_capacity: true } },
    },
  })

  if (!schedule) {
    return NextResponse.json({ message: "Jadwal tidak ditemukan." }, { status: 404 })
  }

  const seats = await prisma.scheduleSeat.findMany({
    where: { scheduleId: id },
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
  })

  return NextResponse.json({ data: { schedule, seats } })
}
