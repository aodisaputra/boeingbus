import { prisma } from "@/prisma/prisma"
import { userActor } from "@/lib/audit-actor"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { NextResponse } from "next/server"
import { parseDateOnly } from "@/lib/booking-export"
import { recordScheduleHistory } from "@/lib/schedule-history"
import { logActivity } from "@/lib/activity-log"
import {
  ensureBusSeatLayout,
  snapshotSeatsForSchedule,
} from "@/lib/schedule-seat"
import { syncScheduleAvailability } from "@/lib/schedule-availability"
import { resolveSchedulePricing } from "@/lib/schedule-discount"
import { parseSort } from "@/lib/sort"
import {
  ScheduleAvailability,
  ScheduleSeatStatus,
  SeatKind,
} from "@/lib/generated/prisma/client"

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10))
  const limit = Math.min(
    100,
    Math.max(1, parseInt(searchParams.get("limit") || "10", 10))
  )
  const search = searchParams.get("search") || ""
  const skip = (page - 1) * limit

  const departureCityId = searchParams.get("departureCity")
  const arrivalCityId = searchParams.get("arrivalCity")
  const busId = searchParams.get("busId")
  const staffId = searchParams.get("staffId")
  const timeSlot = searchParams.get("timeSlot") || ""
  const minPrice = Number(searchParams.get("minPrice") || "")
  const maxPrice = Number(searchParams.get("maxPrice") || "")
  const availabilityStatus = searchParams.get("availabilityStatus") || ""
  const dateFrom = searchParams.get("dateFrom")
  const dateTo = searchParams.get("dateTo")
  const departureTime = searchParams.get("departureTime")
  const backTime = searchParams.get("backTime")
  const date = searchParams.get("date")
  const includeInactive = searchParams.get("includeInactive") === "1"
  const orderByCreated = searchParams.get("order") === "created"
  const hasSort = searchParams.has("sortBy")
  const { sortBy, sortDir } = parseSort(
    searchParams,
    ["departureTime"] as const,
    "departureTime",
    "asc"
  )

  if (departureCityId && arrivalCityId && departureCityId === arrivalCityId) {
    return NextResponse.json(
      { message: "Kota asal dan tujuan tidak boleh sama." },
      { status: 400 }
    )
  }

  let dateStart: Date | null = null
  let dateEnd: Date | null = null

  try {
    if (dateFrom || dateTo) {
      dateStart = parseDateOnly(dateFrom || dateTo!, false)
      dateEnd = parseDateOnly(dateTo || dateFrom!, true)
    } else if (date) {
      dateStart = parseDateOnly(date, false)
      dateEnd = parseDateOnly(date, true)
    }
  } catch (error: any) {
    return NextResponse.json(
      { message: error?.message || "Tanggal tidak valid." },
      { status: 400 }
    )
  }

  await syncScheduleAvailability()

  const where: any = {
    AND: [],
  }

  if (!includeInactive) {
    where.availabilityStatus = ScheduleAvailability.OPEN
  }

  if (departureCityId) where.departureCityId = departureCityId
  if (arrivalCityId) where.arrivalCityId = arrivalCityId
  if (busId) where.busId = busId
  if (staffId) {
    where.staff = {
      some: { staffId },
    }
  }
  if (search) {
    where.AND.push({
      OR: [
        { bus: { name: { contains: search } } },
        { departureCity: { name: { contains: search } } },
        { arrivalCity: { name: { contains: search } } },
      ],
    })
  }
  if (Number.isFinite(minPrice) && minPrice > 0) {
    where.price = { ...(where.price || {}), gte: minPrice }
  }
  if (Number.isFinite(maxPrice) && maxPrice > 0) {
    where.price = { ...(where.price || {}), lte: maxPrice }
  }
  if (
    availabilityStatus === ScheduleAvailability.OPEN ||
    availabilityStatus === ScheduleAvailability.CLOSED
  ) {
    where.availabilityStatus = availabilityStatus
  }
  if (timeSlot === "pagi" || timeSlot === "siang" || timeSlot === "sore") {
    const [startHour, endHour] =
      timeSlot === "pagi" ? [5, 11] : timeSlot === "siang" ? [12, 16] : [17, 23]
    const rows = await prisma.$queryRaw<{ id: string }[]>`
      SELECT id FROM \`Schedule\`
      WHERE HOUR(DATE_ADD(departureTime, INTERVAL 8 HOUR)) BETWEEN ${startHour} AND ${endHour}
    `
    where.id = { in: rows.map((row) => row.id) }
  }
  if (dateStart && dateEnd) {
    where.departureTime = {
      gte: dateStart,
      lte: dateEnd,
    }
  } else if (departureTime && backTime) {
    where.departureTime = {
      gte: new Date(departureTime),
      lte: new Date(backTime),
    }
  }
  if (where.AND.length === 0) delete where.AND

  const [schedules, count, priceAggregate, availabilityGroups] = await Promise.all([
    prisma.schedule.findMany({
      where,
      skip,
      take: limit,
      include: {
        bus: {
          include: {
            facilities: {
              include: { facility: true },
            },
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
        _count: {
          select: {
            seats: { where: { kind: SeatKind.PASSENGER } },
            bookings: true,
          },
        },
      },
      orderBy: hasSort
        ? { departureTime: sortDir }
        : orderByCreated
          ? { createdAt: "desc" }
          : { departureTime: "asc" },
    }),
    prisma.schedule.count({ where }),
    prisma.schedule.aggregate({
      _min: { price: true },
      _max: { price: true },
    }),
    prisma.schedule.groupBy({
      by: ["availabilityStatus"],
    }),
  ])

  const soldSeats = await prisma.scheduleSeat.groupBy({
    by: ["scheduleId"],
    where: {
      scheduleId: { in: schedules.map((schedule) => schedule.id) },
      kind: SeatKind.PASSENGER,
      status: ScheduleSeatStatus.BOOKED,
    },
    _count: { _all: true },
  })
  const soldBySchedule = new Map(
    soldSeats.map((item) => [item.scheduleId, item._count._all])
  )

  const remapped = schedules.map(({ _count, ...schedule }) => ({
    ...schedule,
    basePrice: schedule.basePrice || schedule.price,
    seat_total: _count.seats || schedule.bus.seat_capacity,
    seat_sold: soldBySchedule.get(schedule.id) || 0,
    booking_count: _count.bookings,
    bus: {
      ...schedule.bus,
      facilities: schedule.bus.facilities.map((f) => f.facility),
    },
  }))

  return NextResponse.json({
    data: remapped,
    total: count,
    priceRange: {
      min: priceAggregate._min.price || 0,
      max: priceAggregate._max.price || 0,
    },
    statusOptions: {
      availability: availabilityGroups.map((item) => item.availabilityStatus),
    },
  })
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions)

  if (!session?.user?.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 })
  }

  if (!["ADM", "OPT"].includes(String(session.user.role))) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 })
  }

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

  if (!busId || !departureCityId || !arrivalCityId || !departureTime || !arrivalTime) {
    return NextResponse.json(
      { message: "Missing required fields" },
      { status: 400 }
    )
  }

  const nextDepartureTime = new Date(departureTime)
  const nextArrivalTime = new Date(arrivalTime)
  let pricing

  try {
    pricing = await resolveSchedulePricing({
      basePrice: Number(basePrice ?? price),
      departureTime: nextDepartureTime,
    })
  } catch (error: any) {
    return NextResponse.json(
      { message: error?.message || "Harga tiket tidak valid." },
      { status: 400 }
    )
  }

  const selectedStaffIds = Array.isArray(staffIds)
    ? staffIds.map(String)
    : []

  if (selectedStaffIds.length === 0) {
    return NextResponse.json(
      { message: "Pilih minimal satu kernet verifikasi." },
      { status: 400 }
    )
  }

  const bus = await prisma.bus.findUnique({
    where: { id: busId },
  })

  if (!bus) {
    return NextResponse.json({ message: "Bus not found" }, { status: 404 })
  }

  await ensureBusSeatLayout(busId)

  const schedule = await prisma.$transaction(async (tx) => {
    const created = await tx.schedule.create({
      data: {
        busId,
        departureCityId,
        arrivalCityId,
        departureTime: nextDepartureTime,
        arrivalTime: nextArrivalTime,
        basePrice: pricing.basePrice,
        discountPercent: pricing.discountPercent,
        price: pricing.price,
        seat_available: bus.seat_capacity,
        isActive: true,
        autoGenerate: true,
        availabilityStatus: ScheduleAvailability.OPEN,
      },
      include: {
        bus: true,
        departureCity: true,
        arrivalCity: true,
      },
    })

    await snapshotSeatsForSchedule({
      scheduleId: created.id,
      busId,
      actor: userActor(session.user.id),
      txClient: tx,
    })

    if (selectedStaffIds.length > 0) {
      await tx.scheduleStaff.createMany({
        data: selectedStaffIds.map((staffId) => ({
          scheduleId: created.id,
          staffId,
          assignedById: session.user.id,
        })),
        skipDuplicates: true,
      })
      await recordScheduleHistory({
        scheduleId: created.id,
        action: "STAFF_ASSIGNED",
        actor: userActor(session.user.id),
        notes: `Menugaskan ${selectedStaffIds.length} kernet verifikasi.`,
        txClient: tx,
      })
    }

    await recordScheduleHistory({
      scheduleId: created.id,
      action: "CREATED",
      actor: userActor(session.user.id),
      notes: "Jadwal dibuat.",
      availabilityStatus: ScheduleAvailability.OPEN,
      txClient: tx,
    })

    return created
  })

  await syncScheduleAvailability(schedule.id)

  await logActivity({
    userId: session.user.id,
    action: "CREATE",
    description: `Membuat jadwal ${schedule.departureCity.name} - ${schedule.arrivalCity.name}.`,
  })

  return NextResponse.json(
    { message: "Schedule created successfully", data: schedule },
    { status: 201 }
  )
}