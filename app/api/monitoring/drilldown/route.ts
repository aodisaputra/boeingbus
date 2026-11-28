import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/prisma/prisma"
import { TicketPaymentStatus } from "@/lib/generated/prisma/client"
import { parseDateOnly } from "@/lib/booking-export"
import type { MonitoringDrilldownTicket } from "@/lib/monitoring"

function scheduleFilter(route: string, busId: string) {
  const where: {
    busId?: string
    departureCity?: { name: string }
    arrivalCity?: { name: string }
  } = {}

  if (busId) where.busId = busId

  if (route) {
    const [departureCity, arrivalCity] = route.split(" → ")
    if (departureCity) where.departureCity = { name: departureCity }
    if (arrivalCity) where.arrivalCity = { name: arrivalCity }
  }

  return where
}

export async function GET(req: Request) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 })
  }
  if (!["ADM", "OPT"].includes(String(session.user.role))) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 })
  }

  const { searchParams } = new URL(req.url)
  const startDate = searchParams.get("startDate") || ""
  const endDate = searchParams.get("endDate") || startDate
  const allPeriod = searchParams.get("allPeriod") === "1" || !startDate
  const route = searchParams.get("route") || ""
  const busId = searchParams.get("busId") || ""
  const page = Math.max(1, Number(searchParams.get("page") || 1))
  const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") || 20)))

  let start: Date | null = null
  let end: Date | null = null

  if (!allPeriod) {
    try {
      start = parseDateOnly(startDate, false)
      end = parseDateOnly(endDate, true)
    } catch (error: any) {
      return NextResponse.json(
        { message: error?.message || "Tanggal tidak valid." },
        { status: 400 }
      )
    }

    if (start.getTime() > end.getTime()) {
      return NextResponse.json(
        { message: "Tanggal mulai tidak boleh lebih besar dari tanggal akhir." },
        { status: 400 }
      )
    }
  }

  const scheduleWhere = scheduleFilter(route, busId)
  const where = {
    paymentStatus: TicketPaymentStatus.PAID,
    booking: {
      paidAt: start && end ? { gte: start, lte: end } : { not: null },
      schedule: scheduleWhere,
    },
  }

  const [tickets, total, aggregate] = await Promise.all([
    prisma.ticket.findMany({
      where,
      select: {
        id: true,
        ticketCode: true,
        passengerName: true,
        seatName: true,
        price: true,
        status: true,
        booking: {
          select: {
            id: true,
            bookingCode: true,
            name: true,
            phoneNumber: true,
            paidAt: true,
            paymentMethod: true,
            schedule: {
              select: {
                departureTime: true,
                arrivalTime: true,
                bus: { select: { name: true } },
                departureCity: { select: { name: true } },
                arrivalCity: { select: { name: true } },
              },
            },
          },
        },
      },
      orderBy: { booking: { paidAt: "desc" } },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.ticket.count({ where }),
    prisma.ticket.aggregate({
      where,
      _sum: { price: true },
    }),
  ])

  const rows = tickets.map(
    (ticket): MonitoringDrilldownTicket => ({
      id: ticket.id,
      ticketCode: ticket.ticketCode,
      passengerName: ticket.passengerName,
      seatName: ticket.seatName,
      price: ticket.price,
      status: ticket.status,
      bookingId: ticket.booking.id,
      bookingCode: ticket.booking.bookingCode,
      bookingName: ticket.booking.name,
      bookingPhone: ticket.booking.phoneNumber,
      paidAt: ticket.booking.paidAt?.toISOString() || null,
      paymentMethod: ticket.booking.paymentMethod,
      route: `${ticket.booking.schedule.departureCity.name} → ${ticket.booking.schedule.arrivalCity.name}`,
      unit: ticket.booking.schedule.bus.name,
      departureTime: ticket.booking.schedule.departureTime.toISOString(),
      arrivalTime: ticket.booking.schedule.arrivalTime.toISOString(),
    })
  )

  return NextResponse.json({
    meta: {
      startDate: allPeriod ? null : startDate,
      endDate: allPeriod ? null : endDate,
      allPeriod,
      page,
      limit,
      total,
    },
    summary: {
      revenue: aggregate._sum.price || 0,
      tickets: total,
    },
    tickets: rows,
  })
}
