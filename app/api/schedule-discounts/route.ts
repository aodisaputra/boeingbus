import { prisma } from "@/prisma/prisma"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { NextResponse } from "next/server"
import { logActivity } from "@/lib/activity-log"
import {
  getScheduleWeekdayDiscounts,
  validateDiscountPercent,
} from "@/lib/schedule-discount"

async function requireOperator() {
  const session = await getServerSession(authOptions)

  if (!session?.user?.id) {
    return {
      session: null,
      response: NextResponse.json({ message: "Unauthorized" }, { status: 401 }),
    }
  }

  if (!["ADM", "OPT"].includes(String(session.user.role))) {
    return {
      session: null,
      response: NextResponse.json({ message: "Forbidden" }, { status: 403 }),
    }
  }

  return { session, response: null }
}

export async function GET() {
  const auth = await requireOperator()
  if (auth.response) return auth.response

  const data = await getScheduleWeekdayDiscounts()
  return NextResponse.json({ data })
}

export async function PUT(req: Request) {
  const auth = await requireOperator()
  if (auth.response) return auth.response

  const body = await req.json().catch(() => ({}))
  const rows = Array.isArray(body?.discounts) ? body.discounts : []
  const discounts = new Map<number, number>()

  try {
    for (const row of rows) {
      const dayOfWeek = Number(row?.dayOfWeek)
      if (!Number.isInteger(dayOfWeek) || dayOfWeek < 1 || dayOfWeek > 7) {
        throw new Error("Hari diskon tidak valid.")
      }
      discounts.set(dayOfWeek, validateDiscountPercent(row?.percent))
    }
  } catch (error: any) {
    return NextResponse.json(
      { message: error?.message || "Template diskon tidak valid." },
      { status: 400 }
    )
  }

  if (discounts.size !== 7) {
    return NextResponse.json(
      { message: "Konfigurasi diskon Senin sampai Minggu harus lengkap." },
      { status: 400 }
    )
  }

  await prisma.$transaction(async (tx) => {
    for (const [dayOfWeek, percent] of discounts) {
      await tx.scheduleWeekdayDiscount.upsert({
        where: { dayOfWeek },
        update: { percent },
        create: { dayOfWeek, percent },
      })
    }
  })

  await logActivity({
    userId: auth.session!.user.id,
    action: "UPDATE",
    description: "Memperbarui template diskon mingguan jadwal.",
  })

  const data = await getScheduleWeekdayDiscounts()
  return NextResponse.json({ data })
}
