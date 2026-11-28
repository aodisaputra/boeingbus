import { prisma } from "@/prisma/prisma"
import {
  SCHEDULE_WEEKDAYS,
  calculateSchedulePricing,
  type ScheduleWeekdayDiscount,
} from "./schedule-discount-shared"

export * from "./schedule-discount-shared"

export async function getScheduleWeekdayDiscounts(): Promise<
  ScheduleWeekdayDiscount[]
> {
  const rows = await prisma.scheduleWeekdayDiscount.findMany({
    orderBy: { dayOfWeek: "asc" },
  })
  const percentByDay = new Map(rows.map((row) => [row.dayOfWeek, row.percent]))

  return SCHEDULE_WEEKDAYS.map((day) => ({
    dayOfWeek: day.dayOfWeek,
    label: day.label,
    percent: percentByDay.get(day.dayOfWeek) ?? 0,
  }))
}

export async function resolveSchedulePricing({
  basePrice,
  departureTime,
}: {
  basePrice: number
  departureTime: Date | string
}) {
  const discounts = await getScheduleWeekdayDiscounts()
  return calculateSchedulePricing({ basePrice, departureTime, discounts })
}
