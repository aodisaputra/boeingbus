import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/prisma/prisma"
import { logActivity } from "@/lib/activity-log"
import {
  generateDefaultSeatLayout,
  normalizeSeatLayout,
} from "@/lib/seat-layout"
import { SeatKind } from "@/lib/generated/prisma/client"

async function requireAdminOrOperator() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return { session: null, response: NextResponse.json({ message: "Unauthorized" }, { status: 401 }) }
  }
  if (!["ADM", "OPT"].includes(String(session.user.role))) {
    return { session: null, response: NextResponse.json({ message: "Forbidden" }, { status: 403 }) }
  }
  return { session, response: null }
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { session, response } = await requireAdminOrOperator()
  if (!session || response) return response

  const { id } = await params
  const bus = await prisma.bus.findUnique({
    where: { id },
    select: { id: true, name: true, seat_capacity: true },
  })

  if (!bus) {
    return NextResponse.json({ message: "Bus tidak ditemukan." }, { status: 404 })
  }

  const storedSeats = await prisma.busSeat.findMany({
    where: { busId: id },
    orderBy: [{ row: "asc" }, { column: "asc" }],
  })

  const seats =
    storedSeats.length > 0
      ? storedSeats
      : generateDefaultSeatLayout(bus.seat_capacity).map((seat, index) => ({
          id: `generated-${index}`,
          busId: id,
          name: seat.name,
          row: seat.row,
          column: seat.column,
          kind: seat.kind,
        }))

  return NextResponse.json({ data: { bus, seats } })
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { session, response } = await requireAdminOrOperator()
  if (!session || response) return response

  const { id } = await params
  const body = await req.json().catch(() => ({}))
  const bus = await prisma.bus.findUnique({ where: { id } })

  if (!bus) {
    return NextResponse.json({ message: "Bus tidak ditemukan." }, { status: 404 })
  }

  const normalized = normalizeSeatLayout(
    Array.isArray(body?.seats) ? body.seats : [],
    bus.seat_capacity
  )
  const seats = normalized.seats.some((seat) => seat.kind === "DRIVER")
    ? normalized.seats
    : [
        { name: "DRIVER", row: 0, column: 3, kind: "DRIVER" as const },
        ...normalized.seats,
      ]
  const passengerCount = normalized.passengerCount

  if (passengerCount < 1) {
    return NextResponse.json(
      { message: "Bus harus memiliki minimal satu kursi penumpang." },
      { status: 400 }
    )
  }

  const saved = await prisma.$transaction(async (tx) => {
    await tx.busSeat.deleteMany({ where: { busId: id } })
    await tx.busSeat.createMany({
      data: seats.map((seat) => ({
        busId: id,
        name: seat.name,
        row: seat.row,
        column: seat.column,
        kind: seat.kind as SeatKind,
      })),
    })

    await tx.bus.update({
      where: { id },
      data: { seat_capacity: passengerCount },
    })

    return tx.busSeat.findMany({
      where: { busId: id },
      orderBy: [{ row: "asc" }, { column: "asc" }],
    })
  })

  await logActivity({
    userId: session.user.id,
    action: "UPDATE",
    description: `Memperbarui layout kursi bus ${bus.name} (${passengerCount} kursi).`,
  })

  return NextResponse.json({
    message: "Layout kursi berhasil disimpan.",
    data: { seats: saved, passengerCount },
  })
}
