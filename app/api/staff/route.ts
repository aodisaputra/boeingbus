import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/prisma/prisma"

export async function GET() {
  const session = await getServerSession(authOptions)

  if (!session?.user?.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 })
  }

  if (!["ADM", "OPT"].includes(String(session.user.role))) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 })
  }

  const staff = await prisma.user.findMany({
    where: { role: { code: "STAFF" } },
    select: {
      id: true,
      name: true,
      fullName: true,
      email: true,
      phoneNumber: true,
    },
    orderBy: { name: "asc" },
  })

  return NextResponse.json({ data: staff })
}
