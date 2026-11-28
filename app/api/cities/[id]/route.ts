import { prisma } from "@/prisma/prisma"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { NextResponse } from "next/server"
import { logActivity } from "@/lib/activity-log"

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions)

  if (!session?.user?.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 })
  }

  const { id } = await params
  const { name } = await req.json()

  if (!name) {
    return NextResponse.json(
      { message: "City name is required" },
      { status: 400 }
    )
  }

  const city = await prisma.city.findUnique({
    where: { id },
  })

  if (!city) {
    return NextResponse.json({ message: "Not found" }, { status: 404 })
  }

  try {
    const updated = await prisma.city.update({
      where: { id },
      data: { name },
    })

    await logActivity({
      userId: session.user.id,
      action: "UPDATE",
      description: `Memperbarui kota ${updated.name}.`,
    })

    return NextResponse.json(updated)
  } catch {
    return NextResponse.json(
      { message: "City name already used" },
      { status: 400 }
    )
  }
}

export async function DELETE(
  _: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions)

  if (!session?.user?.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 })
  }

  const { id } = await params

  const city = await prisma.city.findUnique({
    where: { id },
  })

  if (!city) {
    return NextResponse.json({ message: "Not found" }, { status: 404 })
  }

  const usedInSchedule = await prisma.schedule.findFirst({
    where: {
      OR: [
        { departureCityId: id },
        { arrivalCityId: id },
      ],
    },
  })

  if (usedInSchedule) {
    return NextResponse.json(
      { message: "City is used in schedules and cannot be deleted" },
      { status: 409 }
    )
  }

  await prisma.city.delete({
    where: { id },
  })

  await logActivity({
    userId: session.user.id,
    action: "DELETE",
    description: `Menghapus kota ${city.name}.`,
  })

  return NextResponse.json({ message: "City deleted" })
}
