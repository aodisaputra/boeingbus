import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/prisma/prisma"
import { Prisma, ActivityAction } from "@/lib/generated/prisma/client"
import { parseSort } from "@/lib/sort"
import { ACTIVITY_ACTIONS } from "@/data/activity-actions"

const SORT_FIELDS = ["createdAt"] as const

export async function GET(req: Request) {
  const session = await getServerSession(authOptions)

  if (!session?.user?.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 })
  }

  if (!["ADM", "OPT"].includes(String(session.user.role))) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 })
  }

  const { searchParams } = new URL(req.url)
  const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10))
  const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "10", 10)))
  const search = searchParams.get("search") || ""
  const actionParam = searchParams.get("action") || ""
  const skip = (page - 1) * limit
  const { sortBy, sortDir } = parseSort(searchParams, SORT_FIELDS, "createdAt", "desc")

  const action = ACTIVITY_ACTIONS.includes(actionParam as ActivityAction)
    ? (actionParam as ActivityAction)
    : null

  const where: Prisma.ActivityLogWhereInput = {
    ...(action ? { action } : {}),
    ...(search
      ? {
          OR: [
            { user: { fullName: { contains: search } } },
            { user: { name: { contains: search } } },
            { description: { contains: search } },
          ],
        }
      : {}),
  }

  const orderBy: Prisma.ActivityLogOrderByWithRelationInput[] = [{ createdAt: sortDir }]

  const [logs, total] = await Promise.all([
    prisma.activityLog.findMany({
      where,
      skip,
      take: limit,
      orderBy,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            fullName: true,
            email: true,
          },
        },
      },
    }),
    prisma.activityLog.count({ where }),
  ])

  return NextResponse.json({
    data: logs,
    total,
    actions: ACTIVITY_ACTIONS,
    sortBy,
    sortDir,
  })
}
