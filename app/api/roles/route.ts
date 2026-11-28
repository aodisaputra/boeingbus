import { prisma } from "@/prisma/prisma"
import { parseSort } from "@/lib/sort"
import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"

export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user) {
      return NextResponse.json(
        { error: "Unauthorized: Please log in." },
        { status: 401 }
      )
    }

    if (session.user.role !== "ADM") {
      return NextResponse.json(
        { error: "Akses hanya untuk Administrator." },
        { status: 403 }
      )
    }

    const { searchParams } = new URL(req.url)
    const page = parseInt(searchParams.get("page") || "1")
    const limit = parseInt(searchParams.get("limit") || "10")
    const search = searchParams.get("search") || ""
    const code = searchParams.get("code") || ""
    const { sortBy, sortDir } = parseSort(searchParams, ["createdAt"] as const, "createdAt", "desc")
    
    const skip = (page - 1) * limit

    const whereCondition = {
      ...(code ? { code: code as any } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search } },
              { code: { equals: search as any } },
            ],
          }
        : {}),
    }

    const [roles, total] = await Promise.all([
      prisma.role.findMany({
        where: whereCondition,
        skip,
        take: limit,
        orderBy: { createdAt: sortDir },
      }),
      prisma.role.count({ where: whereCondition })
    ])

    return NextResponse.json({
      data: roles,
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
