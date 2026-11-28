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
  const assignment = await prisma.scheduleStaff.findUnique({
    where: { scheduleId_staffId: { scheduleId: id, staffId: session.user.id } },
    include: { assignedBy: { select: { id: true, name: true, fullName: true } } },
  })

  if (!assignment) {
    return NextResponse.json(
      { message: "Anda tidak ditugaskan pada jadwal ini." },
      { status: 403 }
    )
  }


  const schedule = await prisma.schedule.findUnique({
    where: { id },
    include: {
      bus: true,
      departureCity: true,
      arrivalCity: true,
      staff: {
        include: {
          staff: { select: { id: true, name: true, fullName: true, email: true } },
          assignedBy: { select: { id: true, name: true, fullName: true } },
        },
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
      },
      bookings: {
        include: {
          passengers: { orderBy: { passengerIndex: "asc" } },
          tickets: {
            include: { passenger: true, histories: { include: { actor: { select: HISTORY_ACTOR_SELECT } }, orderBy: { createdAt: "desc" } } },
            orderBy: { passengerIndex: "asc" },
          },
          histories: { include: { actor: { select: HISTORY_ACTOR_SELECT } }, orderBy: { createdAt: "desc" } },
        },
        orderBy: { createdAt: "asc" },
      },
    },
  })

  if (!schedule) {
    return NextResponse.json({ message: "Jadwal tidak ditemukan." }, { status: 404 })
  }

  await logActivity({
    userId: session.user.id,
    action: "VIEW",
    description: `Melihat detail jadwal ${id}.`,
  })

  const now = new Date()
  const window = getVerificationWindow(
    schedule.departureTime,
    schedule.arrivalTime
  )

  return NextResponse.json({
    data: {
      ...schedule,
      verificationWindow: {
        opensAt: window.opensAt.toISOString(),
        closesAt: window.closesAt.toISOString(),
        isOpen: now >= window.opensAt && now <= window.closesAt,
      },
    },
  })
}
