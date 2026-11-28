import { prisma } from "@/prisma/prisma"
import { parseSort } from "@/lib/sort"
import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { logActivity } from "@/lib/activity-log"

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)

    const page = parseInt(searchParams.get("page") || "1")
    const limit = parseInt(searchParams.get("limit") || "10")
    const search = searchParams.get("search") || ""
    const facilityId = searchParams.get("facilityId") || ""
    const { sortBy, sortDir } = parseSort(searchParams, ["createdAt"] as const, "createdAt", "desc")

    const skip = (page - 1) * limit

    const whereCondition: any = {
      ...(facilityId ? { id: facilityId } : {}),
      ...(search
        ? {
            name: {
              contains: search,
            },
          }
        : {}),
    }

    const [facilities, total] = await Promise.all([
      prisma.facility.findMany({
        where: whereCondition,
        skip,
        take: limit,
        orderBy: { createdAt: sortDir },
      }),
      prisma.facility.count({ where: whereCondition }),
    ])

    return NextResponse.json({
      data: facilities,
      total,
    })
  } catch (err) {
    console.error("API Error:", err)
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    )
  }
}

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user) {
      return NextResponse.json(
        { error: "Unauthorized: Please log in." },
        { status: 401 }
      )
    }

    const { name } = await req.json()

    if (!name) {
      return NextResponse.json(
        { error: "Data name is required" },
        { status: 400 }
      )
    }

    const facility = await prisma.facility.create({
      data: { name }
    })

    await logActivity({
      userId: session.user.id,
      action: "CREATE",
      description: `Menambahkan fasilitas ${facility.name}.`,
    })

    return NextResponse.json(
      { message: "Data created successfully", data: facility },
      { status: 201 }
    )
  } catch (err: any) {
    console.error("API Error:", err)

    if (err.code === "P2002") {
      return NextResponse.json(
        { error: "Data already exists" },
        { status: 409 }
      )
    }

    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    )
  }
}