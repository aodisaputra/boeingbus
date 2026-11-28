import { prisma } from "@/prisma/prisma"
import { parseSort } from "@/lib/sort"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { NextResponse } from "next/server"
import { logActivity } from "@/lib/activity-log"
import { ensureBusSeatLayout } from "@/lib/schedule-seat"
import { BusStatus } from "@/lib/generated/prisma/client"

export async function GET(req: Request) {
  const session = await getServerSession(authOptions)

  if (!session?.user?.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 })
  }

  if (!["ADM", "OPT"].includes(String(session.user.role))) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 })
  }

  const { searchParams } = new URL(req.url)
  const page = parseInt(searchParams.get("page") || "1")
  const limit = parseInt(searchParams.get("limit") || "10")
  const search = searchParams.get("search") || ""
  const { sortBy, sortDir } = parseSort(searchParams, ["createdAt"] as const, "createdAt", "desc")
  const status = searchParams.get("status") || ""
  const facilityIds = (searchParams.get("facilityIds") || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean)

  const skip = (page - 1) * limit

  const andConditions: any[] = []

  if (search) {
    andConditions.push({
      OR: [
        { name: { contains: search } },
        { facilities: { some: { facility: { name: { contains: search } } } } },
      ],
    })
  }

  if (status === BusStatus.ACTIVE || status === BusStatus.INACTIVE) {
    andConditions.push({ status: status as BusStatus })
  }

  for (const facilityId of facilityIds) {
    andConditions.push({ facilities: { some: { facilityId } } })
  }

  const whereCondition = andConditions.length > 0 ? { AND: andConditions } : {}

  const [buses, total] = await Promise.all([
    prisma.bus.findMany({
      where: whereCondition,
      skip,
      take: limit,
      include: {
        facilities: {
          include: {
            facility: true,
          },
        },
      },
      orderBy: { createdAt: sortDir },
    }),
    prisma.bus.count({
      where: whereCondition,
    }),
  ])

  const remapped = buses.map((bus) => ({
    id: bus.id,
    name: bus.name,
    seat_capacity: bus.seat_capacity,
    status: bus.status,
    createdAt: bus.createdAt,
    updatedAt: bus.updatedAt,
    facility: bus.facilities.map((item) => ({
      id: item.facility.id,
      name: item.facility.name,
    })),
  }))

  return NextResponse.json({
    data: remapped,
    total,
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

  const { name, seat_capacity, facilityIds, status } = await req.json()

  if (!name || !seat_capacity) {
    return NextResponse.json({ message: "Invalid data" }, { status: 400 })
  }

  const bus = await prisma.bus.create({
    data: {
      name,
      seat_capacity,
      status: status === "INACTIVE" ? BusStatus.INACTIVE : BusStatus.ACTIVE,
      facilities: {
        create: facilityIds?.map((facilityId: string) => ({
          facilityId,
        })),
      },
    },
  })

  await ensureBusSeatLayout(bus.id)

  await logActivity({
    userId: session.user.id,
    action: "CREATE",
    description: `Menambahkan bus ${bus.name}.`,
  })

  return NextResponse.json(
    { message: "Created", data: bus },
    { status: 201 }
  )
}