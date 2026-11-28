import { prisma } from "@/prisma/prisma"
import { userActor } from "@/lib/audit-actor"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { NextResponse } from "next/server"
import { ScheduleSeatStatus, SeatKind } from "@/lib/generated/prisma/client"
import { recordScheduleHistory } from "@/lib/schedule-history"
import { logActivity } from "@/lib/activity-log"
import {
  canModifySchedule,
  syncScheduleAvailability,
} from "@/lib/schedule-availability"
import { resolveSchedulePricing } from "@/lib/schedule-discount"
import {
  ensureBusSeatLayout,
  snapshotSeatsForSchedule,
} from "@/lib/schedule-seat"

export async function GET(
  _: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions)
  const canViewInternal =
    Boolean(session?.user?.id) &&
    ["ADM", "OPT"].includes(String(session?.user?.role))

  const { id } = await params

  await syncScheduleAvailability(id)

  const schedule = await prisma.schedule.findUnique({
    where: { id },
    select: {
      id: true,
      departureTime: true,
      arrivalTime: true,
      price: true,
      basePrice: true,
      discountPercent: true,
      seat_available: true,
      createdAt: true,
      updatedAt: true,
      isActive: true,
      availabilityStatus: true,
      closedReason: true,
      bus: {
        select: {
          id: true,
          name: true,
          seat_capacity: true,
          facilities: {
            select: {
              facility: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
        },
      },
      departureCity: true,
      arrivalCity: true,
      ...(canViewInternal
        ? {
            staff: {
              include: {
                staff: {
                  select: { id: true, name: true, email: true, fullName: true },
                },
                assignedBy: {
                  select: { id: true, name: true, fullName: true },
                },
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
              orderBy: { createdAt: "desc" as const },
            },
          }
        : {}),
    },
  })

  if (!schedule) {
    return NextResponse.json({ data: null })
  }

  const [seatTotal, seatSold] = await Promise.all([
    prisma.scheduleSeat.count({
      where: { scheduleId: id, kind: SeatKind.PASSENGER },
    }),
    prisma.scheduleSeat.count({
      where: {
        scheduleId: id,
        kind: SeatKind.PASSENGER,
        status: ScheduleSeatStatus.BOOKED,
      },
    }),
  ])

  return NextResponse.json({
    data: {
      ...schedule,
      basePrice: schedule.basePrice || schedule.price,
      seat_total: seatTotal || schedule.bus.seat_capacity,
      seat_sold: seatSold,
    },
  })
}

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
  const {
    busId,
    departureCityId,
    arrivalCityId,
    departureTime,
    arrivalTime,
    basePrice,
    price,
    staffIds,
  } = await req.json()

  const schedule = await prisma.schedule.findUnique({
    where: { id },
    include: { bus: true },
  })

  if (!schedule) {
    return NextResponse.json({ message: "Schedule not found" }, { status: 404 })
  }

  if (!canModifySchedule(schedule.departureTime)) {
    return NextResponse.json(
      { message: "Jadwal sudah melewati batas hari keberangkatan." },
      { status: 400 }
    )
  }

  const bookingCount = await prisma.booking.count({ where: { scheduleId: id } })

  if (bookingCount > 0) {
    return NextResponse.json(
      { message: "Jadwal sudah memiliki booking dan tidak dapat diubah." },
      { status: 400 }
    )
  }

  const nextBusId = busId || schedule.busId
  const selectedStaffIds = Array.isArray(staffIds)
    ? staffIds.map(String)
    : null

  if (!selectedStaffIds || selectedStaffIds.length === 0) {
    return NextResponse.json(
      { message: "Pilih minimal satu kernet verifikasi." },
      { status: 400 }
    )
  }

  if (bookingCount === 0) {
    await ensureBusSeatLayout(nextBusId)
  }

  const nextDepartureTime = departureTime
    ? new Date(departureTime)
    : schedule.departureTime
  const nextArrivalTime = arrivalTime
    ? new Date(arrivalTime)
    : schedule.arrivalTime

  const resolvedBasePrice =
    basePrice ?? price ?? (schedule.basePrice || schedule.price)
  let pricing

  try {
    pricing = await resolveSchedulePricing({
      basePrice: Number(resolvedBasePrice),
      departureTime: nextDepartureTime,
    })
  } catch (error: any) {
    return NextResponse.json(
      { message: error?.message || "Harga tiket tidak valid." },
      { status: 400 }
    )
  }

  const updatedSchedule = await prisma.$transaction(async (tx) => {
    let data: any = {
      departureTime: nextDepartureTime,
      arrivalTime: nextArrivalTime,
    }

    if (bookingCount === 0) {
      const bus = await tx.bus.findUnique({ where: { id: busId || schedule.busId } })
      if (!bus) throw new Error("Bus not found")

      data = {
        ...data,
        busId,
        departureCityId,
        arrivalCityId,
        basePrice: pricing.basePrice,
        discountPercent: pricing.discountPercent,
        price: pricing.price,
        seat_available: bus.seat_capacity,
      }
    }

    const updated = await tx.schedule.update({
      where: { id },
      data,
      select: {
        id: true,
        departureTime: true,
        arrivalTime: true,
        price: true,
        basePrice: true,
        discountPercent: true,
        seat_available: true,
        isActive: true,
        availabilityStatus: true,
          createdAt: true,
        updatedAt: true,
        bus: {
          select: {
            id: true,
            name: true,
            seat_capacity: true,
          },
        },
        departureCity: true,
        arrivalCity: true,
        staff: {
          include: {
            staff: {
              select: { id: true, name: true, email: true, fullName: true },
            },
          },
        },
      },
    })

    if (bookingCount === 0 && nextBusId !== schedule.busId) {
      await tx.scheduleSeat.deleteMany({ where: { scheduleId: id } })
      await snapshotSeatsForSchedule({
        scheduleId: id,
        busId: nextBusId,
        actor: userActor(session.user.id),
        txClient: tx,
      })
    }

    if (selectedStaffIds) {
      await tx.scheduleStaff.deleteMany({ where: { scheduleId: id } })
      if (selectedStaffIds.length > 0) {
        await tx.scheduleStaff.createMany({
          data: selectedStaffIds.map((staffId) => ({
            scheduleId: id,
            staffId,
            assignedById: session.user.id,
          })),
          skipDuplicates: true,
        })
        await recordScheduleHistory({
          scheduleId: id,
          action: "STAFF_ASSIGNED",
          actor: userActor(session.user.id),
          notes: `Menugaskan ${selectedStaffIds.length} kernet verifikasi.`,
          txClient: tx,
        })
      }
    }

    await recordScheduleHistory({
      scheduleId: id,
      action: "UPDATED",
      actor: userActor(session.user.id),
      notes: "Jadwal diperbarui.",
      availabilityStatus: updated.availabilityStatus,
      txClient: tx,
    })

    return updated
  })

  await syncScheduleAvailability(id)

  await logActivity({
    userId: session.user.id,
    action: "UPDATE",
    description: `Memperbarui jadwal ${id}.`,
  })

  return NextResponse.json(updatedSchedule)
}

export async function DELETE(
  _: Request,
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

  const schedule = await prisma.schedule.findUnique({
    where: { id },
    include: { bus: true },
  })

  if (!schedule) {
    return NextResponse.json({ message: "Schedule not found" }, { status: 404 })
  }

  if (!canModifySchedule(schedule.departureTime)) {
    return NextResponse.json(
      { message: "Jadwal sudah melewati batas hari keberangkatan." },
      { status: 400 }
    )
  }

  const bookingCount = await prisma.booking.count({ where: { scheduleId: id } })
  if (bookingCount > 0) {
    return NextResponse.json(
      { message: "Jadwal tidak dapat dihapus karena sudah memiliki booking." },
      { status: 400 }
    )
  }

  await prisma.schedule.delete({
    where: { id },
  })

  await logActivity({
    userId: session.user.id,
    action: "DELETE",
    description: `Menghapus jadwal ${id}.`,
  })

  return NextResponse.json({ message: "Schedule deleted" })
}