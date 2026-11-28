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

  if (!session) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 })
  }

  const { id } = await params
  const { name } = await req.json()

  if (!name) {
    return NextResponse.json(
      { message: "Facility name is required" },
      { status: 400 }
    )
  }

  try {
    const facility = await prisma.facility.update({
      where: { id },
      data: { name },
    })

    await logActivity({
      userId: session.user.id,
      action: "UPDATE",
      description: `Memperbarui fasilitas ${facility.name}.`,
    })

    return NextResponse.json({
      message: "Data updated successfully",
      data: facility,
    })
  } catch {
    return NextResponse.json(
      { message: "Data not found or name already used" },
      { status: 404 }
    )
  }
}

export async function DELETE(
  _: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions)

  if (!session) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 })
  }

  const { id } = await params

  const usedInBus = await prisma.busFacility.findFirst({
    where: { facilityId: id },
  })

  if (usedInBus) {
    return NextResponse.json(
      { message: "Data is used in buses and cannot be deleted" },
      { status: 409 }
    )
  }

  const facility = await prisma.facility.delete({
    where: { id },
  })

  await logActivity({
    userId: session.user.id,
    action: "DELETE",
    description: `Menghapus fasilitas ${facility.name}.`,
  })

  return NextResponse.json({ message: "Data deleted successfully" })
}
