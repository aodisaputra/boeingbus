import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/prisma/prisma"
import { ScheduleAvailability, TicketPaymentStatus } from "@/lib/generated/prisma/client"
import { syncScheduleAvailability } from "@/lib/schedule-availability"
import { addDaysToDateKey, dateKeyWITA, todayWITA } from "@/lib/wita-date"
import {
  MONTHS_LONG,
  MONTHS_SHORT,
  monthDateRange,
  type MonitoringCalendarDay,
  type MonitoringComposition,
  type MonitoringCompositionSet,
  type MonitoringKpi,
  type MonitoringPoint,
} from "@/lib/monitoring"

type PeriodKey = "today" | "week" | "mtd" | "ytd"

type Metric = {
  revenue: number
  tickets: number
}

type CompositionMaps = {
  byRoute: Map<string, MonitoringComposition>
  byUnit: Map<string, MonitoringComposition>
}

function emptyMetric(): Metric {
  return { revenue: 0, tickets: 0 }
}

function emptyCompositionMaps(): CompositionMaps {
  return { byRoute: new Map(), byUnit: new Map() }
}

function addTicket(metric: Metric, price: number) {
  metric.revenue += price
  metric.tickets += 1
}

function addComposition(
  maps: CompositionMaps,
  route: string,
  unitId: string,
  unitName: string,
  price: number
) {
  const routeEntry = maps.byRoute.get(route) || {
    key: route,
    label: route,
    revenue: 0,
    tickets: 0,
  }
  routeEntry.revenue += price
  routeEntry.tickets += 1
  maps.byRoute.set(route, routeEntry)

  const unitEntry = maps.byUnit.get(unitId) || {
    key: unitId,
    label: unitName,
    revenue: 0,
    tickets: 0,
  }
  unitEntry.revenue += price
  unitEntry.tickets += 1
  maps.byUnit.set(unitId, unitEntry)
}

function toCompositionSet(maps: CompositionMaps): MonitoringCompositionSet {
  return {
    byRoute: Array.from(maps.byRoute.values()).sort((a, b) => b.revenue - a.revenue),
    byUnit: Array.from(maps.byUnit.values()).sort((a, b) => b.revenue - a.revenue),
  }
}

function toKpi(metric: Metric): MonitoringKpi {
  return {
    revenue: metric.revenue,
    tickets: metric.tickets,
  }
}

export async function GET() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 })
  }
  if (!["ADM", "OPT"].includes(String(session.user.role))) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 })
  }

  const today = todayWITA()
  const currentYear = Number(today.slice(0, 4))
  const currentMonth = Number(today.slice(5, 7))
  const years = Array.from({ length: 5 }, (_, index) => currentYear - 4 + index)
  const currentMonthRange = monthDateRange(currentYear, currentMonth)
  const monthKey = `${currentYear}-${String(currentMonth).padStart(2, "0")}`
  const todayWeekday = new Date(`${today}T00:00:00Z`).getUTCDay()
  const weekStart = addDaysToDateKey(today, -((todayWeekday + 6) % 7))
  const weekEnd = addDaysToDateKey(weekStart, 6)
  const ytdStart = `${currentYear}-01-01`

  const periodRanges: Record<PeriodKey, { start: string; end: string }> = {
    today: { start: today, end: today },
    week: { start: weekStart, end: weekEnd },
    mtd: { start: currentMonthRange.startDate, end: today },
    ytd: { start: ytdStart, end: today },
  }

  const yearMetrics = new Map<string, Metric>()
  const monthMetrics = new Map<string, Metric>()
  const dayMetrics = new Map<string, Metric>()

  for (const year of years) {
    yearMetrics.set(String(year), emptyMetric())
    for (let month = 1; month <= 12; month += 1) {
      monthMetrics.set(`${year}-${String(month).padStart(2, "0")}`, emptyMetric())
    }
  }

  for (let day = 1; day <= currentMonthRange.lastDay; day += 1) {
    dayMetrics.set(
      `${currentYear}-${String(currentMonth).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
      emptyMetric()
    )
  }

  const allMetric = emptyMetric()
  const periodMetrics: Record<PeriodKey, Metric> = {
    today: emptyMetric(),
    week: emptyMetric(),
    mtd: emptyMetric(),
    ytd: emptyMetric(),
  }
  const allComposition = emptyCompositionMaps()
  const periodCompositions: Record<PeriodKey, CompositionMaps> = {
    today: emptyCompositionMaps(),
    week: emptyCompositionMaps(),
    mtd: emptyCompositionMaps(),
    ytd: emptyCompositionMaps(),
  }

  await syncScheduleAvailability()

  const [tickets, openSchedules] = await Promise.all([
    prisma.ticket.findMany({
      where: {
        paymentStatus: TicketPaymentStatus.PAID,
        booking: { paidAt: { not: null } },
      },
      select: {
        price: true,
        booking: {
          select: {
            paidAt: true,
            schedule: {
              select: {
                bus: { select: { id: true, name: true } },
                departureCity: { select: { name: true } },
                arrivalCity: { select: { name: true } },
              },
            },
          },
        },
      },
    }),
    prisma.schedule.findMany({
      where: {
        isActive: true,
        availabilityStatus: ScheduleAvailability.OPEN,
      },
      select: {
        price: true,
        seat_available: true,
      },
    }),
  ])

  const potential = openSchedules.reduce(
    (result, schedule) => {
      const seats = Math.max(0, schedule.seat_available)
      result.tickets += seats
      result.revenue += seats * schedule.price
      return result
    },
    { revenue: 0, tickets: 0, schedules: openSchedules.length }
  )

  for (const ticket of tickets) {
    const paidAt = ticket.booking.paidAt
    if (!paidAt) continue

    const schedule = ticket.booking.schedule
    const key = dateKeyWITA(paidAt)
    const year = key.slice(0, 4)
    const month = key.slice(0, 7)
    const route = `${schedule.departureCity.name} → ${schedule.arrivalCity.name}`

    addTicket(allMetric, ticket.price)
    addComposition(
      allComposition,
      route,
      schedule.bus.id,
      schedule.bus.name,
      ticket.price
    )

    for (const period of Object.keys(periodRanges) as PeriodKey[]) {
      const range = periodRanges[period]
      if (key < range.start || key > range.end) continue
      addTicket(periodMetrics[period], ticket.price)
      addComposition(
        periodCompositions[period],
        route,
        schedule.bus.id,
        schedule.bus.name,
        ticket.price
      )
    }

    const yearMetric = yearMetrics.get(year)
    if (yearMetric) addTicket(yearMetric, ticket.price)

    const monthMetric = monthMetrics.get(month)
    if (monthMetric) addTicket(monthMetric, ticket.price)

    if (key.startsWith(monthKey)) {
      const dayMetric = dayMetrics.get(key)
      if (dayMetric) addTicket(dayMetric, ticket.price)
    }
  }

  const toPoint = (
    metric: Metric | undefined,
    key: string,
    label: string,
    shortLabel: string,
    startDate: string,
    endDate: string
  ): MonitoringPoint => ({
    key,
    label,
    shortLabel,
    startDate,
    endDate,
    revenue: metric?.revenue || 0,
    tickets: metric?.tickets || 0,
  })

  const yoy = years.map((year) =>
    toPoint(
      yearMetrics.get(String(year)),
      String(year),
      String(year),
      String(year),
      `${year}-01-01`,
      `${year}-12-31`
    )
  )

  const monthly = years.flatMap((year) =>
    Array.from({ length: 12 }, (_, index) => {
      const month = index + 1
      const range = monthDateRange(year, month)
      const key = `${year}-${String(month).padStart(2, "0")}`
      return toPoint(
        monthMetrics.get(key),
        key,
        `${MONTHS_LONG[index]} ${year}`,
        MONTHS_SHORT[index],
        range.startDate,
        range.endDate
      )
    })
  )

  const ytd = Array.from({ length: currentMonth }, (_, index) => {
    const month = index + 1
    const range = monthDateRange(currentYear, month)
    const key = `${currentYear}-${String(month).padStart(2, "0")}`
    return toPoint(
      monthMetrics.get(key),
      key,
      `${MONTHS_LONG[index]} ${currentYear}`,
      MONTHS_SHORT[index],
      range.startDate,
      range.endDate
    )
  })

  const calendar: MonitoringCalendarDay[] = Array.from(
    { length: currentMonthRange.lastDay },
    (_, index) => {
      const day = index + 1
      const dateKey = `${currentYear}-${String(currentMonth).padStart(2, "0")}-${String(day).padStart(2, "0")}`
      const metric = dayMetrics.get(dateKey)
      return {
        dateKey,
        day,
        revenue: metric?.revenue || 0,
        tickets: metric?.tickets || 0,
      }
    }
  )

  return NextResponse.json({
    meta: {
      today,
      currentYear,
      currentMonth,
      todayStart: today,
      todayEnd: today,
      weekStart,
      weekEnd,
      monthStart: currentMonthRange.startDate,
      monthEnd: today,
      ytdStart,
      ytdEnd: today,
      monthLabel: `${MONTHS_LONG[currentMonth - 1]} ${currentYear}`,
      years,
    },
    kpi: {
      today: toKpi(periodMetrics.today),
      week: toKpi(periodMetrics.week),
      mtd: toKpi(periodMetrics.mtd),
      ytd: toKpi(periodMetrics.ytd),
      all: toKpi(allMetric),
    },
    composition: {
      today: toCompositionSet(periodCompositions.today),
      week: toCompositionSet(periodCompositions.week),
      mtd: toCompositionSet(periodCompositions.mtd),
      ytd: toCompositionSet(periodCompositions.ytd),
      all: toCompositionSet(allComposition),
    },
    potential,
    yoy,
    monthly,
    ytd,
    calendar,
  })
}
