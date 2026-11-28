import { prisma } from "@/prisma/prisma"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { NextResponse } from "next/server"
import { logActivity } from "@/lib/activity-log"
import { BusStatus } from "@/lib/generated/prisma/client"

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

  const bus = await prisma.bus.findUnique({
    where: { id },
  })

  if (!bus) {
    return NextResponse.json({ message: "Not found" }, { status: 404 })
  }

  const { name, seat_capacity, facilityIds, status } = await req.json()

  await prisma.busFacility.deleteMany({
    where: { busId: id },
  })

  const updated = await prisma.bus.update({
    where: { id },
    data: {
      name,
      seat_capacity,
      ...(status === "ACTIVE" || status === "INACTIVE"
        ? { status: status as BusStatus }
        : {}),
      facilities: {
        create: facilityIds?.map((facilityId: string) => ({
          facilityId,
        })),
      },
    },
  })

  await logActivity({
    userId: session.user.id,
    action: "UPDATE",
    description: `Memperbarui bus ${updated.name}.`,
  })

  return NextResponse.json(updated)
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

  const bus = await prisma.bus.findUnique({
    where: { id },
  })

  if (!bus) {
    return NextResponse.json({ message: "Not found" }, { status: 404 })
  }

  await prisma.schedule.deleteMany({
    where: { busId: id },
  })

  await prisma.busFacility.deleteMany({
    where: { busId: id },
  })

  await prisma.bus.delete({
    where: { id },
  })

  await logActivity({
    userId: session.user.id,
    action: "DELETE",
    description: `Menghapus bus ${bus.name}.`,
  })

  return NextResponse.json({ message: "Deleted" })
}
