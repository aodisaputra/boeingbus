import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/prisma/prisma"
import { parseSort } from "@/lib/sort"
import { getVerificationWindow } from "@/lib/ticket"

export async function GET(req: Request) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id || session.user.role !== "STAFF") {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 })
  }

  const { searchParams } = new URL(req.url)
  const scope = searchParams.get("scope") || "upcoming"
  const search = searchParams.get("search") || ""
  const { sortBy, sortDir } = parseSort(
    searchParams,
    ["departureTime"] as const,
    "departureTime",
    "asc"
  )


  const now = new Date()
  const startOfToday = new Date(now)
  startOfToday.setHours(0, 0, 0, 0)

  const scheduleWhere: any = {}
  if (scope === "today") {
    const endOfToday = new Date(startOfToday)
    endOfToday.setHours(23, 59, 59, 999)
    scheduleWhere.departureTime = { gte: startOfToday, lte: endOfToday }
  } else if (scope !== "all") {
    scheduleWhere.departureTime = { gte: startOfToday }
  }

  if (search) {
    scheduleWhere.AND = [
      {
        OR: [
          { bus: { name: { contains: search } } },
          { departureCity: { name: { contains: search } } },
          { arrivalCity: { name: { contains: search } } },
          { staff: { some: { staffId: session.user.id } } },
        ],
      },
    ]
  }

  const assignments = await prisma.scheduleStaff.findMany({
    where: {
      staffId: session.user.id,
      schedule: scheduleWhere,
    },
    include: {
      assignedBy: {
        select: { id: true, name: true, fullName: true },
      },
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
          bookings: {
            include: {
              passengers: { orderBy: { passengerIndex: "asc" } },
              tickets: { select: { id: true, seatName: true, paymentStatus: true, status: true } },
            },
            orderBy: { createdAt: "asc" },
          },
          histories: {
            include: {
              actor: {
                select: {
                  id: true,
                  name: true,
                  fullName: true,
                  email: true,
                  role: { select: { code: true } },
                },
              },
            },
            orderBy: { createdAt: "desc" },
            take: 10,
          },
        },
      },
    },
    orderBy: [{ schedule: { departureTime: sortDir } }],
  })

  const data = assignments.map(({ schedule, assignedBy }) => {
    const tickets = schedule.bookings.flatMap((booking) => booking.tickets)
    const passengerCount = schedule.bookings.reduce(
      (sum, booking) => sum + booking.totalPeople,
      0
    )
    const verificationWindow = getVerificationWindow(
      schedule.departureTime,
      schedule.arrivalTime
    )
    return {
      ...schedule,
      assignedBy,
      verificationWindow: {
        opensAt: verificationWindow.opensAt.toISOString(),
        closesAt: verificationWindow.closesAt.toISOString(),
        isOpen:
          now >= verificationWindow.opensAt && now <= verificationWindow.closesAt,
      },
      stats: {
        bookingCount: schedule.bookings.length,
        passengerCount,
        verified: tickets.filter((ticket) => ticket.status === "USED").length,
        expired: tickets.filter((ticket) => ticket.status === "EXPIRED").length,
        needsVerification: tickets.filter(
          (ticket) =>
            ticket.paymentStatus === "PAID" &&
            ticket.status === "ISSUED" &&
            schedule.arrivalTime.getTime() > now.getTime()
        ).length,
      },
    }
  })

  return NextResponse.json({ data })
}
