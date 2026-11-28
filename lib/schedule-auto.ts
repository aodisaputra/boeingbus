import cron from "node-cron"
import { prisma } from "@/prisma/prisma"
import {
  ScheduleAvailability,
} from "@/lib/generated/prisma/client"
import { systemActor } from "@/lib/audit-actor"
import { addDaysToDateKey, todayWITA } from "@/lib/wita-date"
import { snapshotSeatsForSchedule } from "@/lib/schedule-seat"
import { recordScheduleHistory } from "@/lib/schedule-history"
import { syncScheduleAvailability } from "@/lib/schedule-availability"
import {
  calculateSchedulePricing,
  getScheduleWeekdayDiscounts,
} from "@/lib/schedule-discount"

type SourceSchedule = {
  id: string
  busId: string
  departureCityId: string
  arrivalCityId: string
  departureTime: Date
  arrivalTime: Date
  price: number
  basePrice: number
  staff: { staffId: string; assignedById: string | null }[]
}

function witaTimeParts(date: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Makassar",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date)
  const get = (type: string) => parts.find((part) => part.type === type)?.value || "00"
  const hour = get("hour") === "24" ? "00" : get("hour")
  return {
    hour,
    minute: get("minute"),
    label: `${hour}:${get("minute")}`,
  }
}

function targetDateKey() {
  return addDaysToDateKey(todayWITA(), 1)
}

function targetStartDate() {
  return new Date(`${targetDateKey()}T00:00:00+08:00`)
}

function seriesKey(schedule: SourceSchedule) {
  return [
    schedule.busId,
    schedule.departureCityId,
    schedule.arrivalCityId,
    witaTimeParts(schedule.departureTime).label,
  ].join("|")
}

export async function runAutoScheduleGeneration() {
  await syncScheduleAvailability()

  const discounts = await getScheduleWeekdayDiscounts()
  const targetDate = targetDateKey()
  const targetStart = targetStartDate()
  const sources = await prisma.schedule.findMany({
    where: {
      autoGenerate: true,
      availabilityStatus: ScheduleAvailability.CLOSED,
      departureTime: { lt: targetStart },
    },
    include: {
      staff: {
        select: { staffId: true, assignedById: true },
      },
    },
    orderBy: { departureTime: "desc" },
  })

  const latestBySeries = new Map<string, SourceSchedule>()
  for (const source of sources) {
    const key = seriesKey(source)
    if (!latestBySeries.has(key)) latestBySeries.set(key, source)
  }

  let created = 0
  let skipped = 0
  let failed = 0

  for (const source of latestBySeries.values()) {
    const time = witaTimeParts(source.departureTime)
    const departureTime = new Date(
      `${targetDate}T${time.hour}:${time.minute}:00+08:00`
    )
    const duration =
      source.arrivalTime.getTime() - source.departureTime.getTime()
    const arrivalTime = new Date(departureTime.getTime() + duration)

    const existing = await prisma.schedule.findFirst({
      where: { busId: source.busId, departureTime },
      select: { id: true },
    })
    if (existing) {
      skipped += 1
      continue
    }

    try {
      const pricing = calculateSchedulePricing({
        basePrice: source.basePrice || source.price,
        departureTime,
        discounts,
      })

      await prisma.$transaction(async (tx) => {
        const schedule = await tx.schedule.create({
          data: {
            busId: source.busId,
            departureCityId: source.departureCityId,
            arrivalCityId: source.arrivalCityId,
            departureTime,
            arrivalTime,
            basePrice: pricing.basePrice,
            discountPercent: pricing.discountPercent,
            price: pricing.price,
            seat_available: 0,
            isActive: true,
            autoGenerate: true,
            availabilityStatus: ScheduleAvailability.OPEN,
            closedReason: null,
          },
        })

        await snapshotSeatsForSchedule({
          scheduleId: schedule.id,
          busId: source.busId,
          actor: systemActor(),
          txClient: tx,
        })

        if (source.staff.length > 0) {
          await tx.scheduleStaff.createMany({
            data: source.staff.map((item) => ({
              scheduleId: schedule.id,
              staffId: item.staffId,
              assignedById: item.assignedById,
            })),
            skipDuplicates: true,
          })
        }

        await recordScheduleHistory({
          scheduleId: schedule.id,
          action: "CREATED",
          actor: systemActor(),
          notes: `Jadwal otomatis besok dibuat dari jadwal ${source.id}.`,
          availabilityStatus: ScheduleAvailability.OPEN,
          txClient: tx,
        })

        await tx.schedule.update({
          where: { id: source.id },
          data: { autoGenerate: false },
        })

        await recordScheduleHistory({
          scheduleId: source.id,
          action: "UPDATED",
          actor: systemActor(),
          notes: `Auto Generate dinonaktifkan setelah membuat jadwal ${schedule.id}.`,
          txClient: tx,
        })
      })
      created += 1
    } catch (error: any) {
      failed += 1
      if (error?.code !== "P2002") {
        console.error("[schedule-auto] Gagal membuat jadwal:", error)
      }
    }
  }

  return { targetDate, created, skipped, failed }
}

export function startScheduleAutoScheduler() {
  if (process.env.SCHEDULE_AUTO_CRON_ENABLED === "false") return

  const globalState = globalThis as typeof globalThis & {
    __boeingbusScheduleCronStarted?: boolean
  }

  if (globalState.__boeingbusScheduleCronStarted) return
  globalState.__boeingbusScheduleCronStarted = true

  cron.schedule(
    "0 0 * * *",
    () => {
      void runAutoScheduleGeneration().catch((error) => {
        console.error("[schedule-auto] Scheduler gagal:", error)
      })
    },
    { timezone: "Asia/Makassar" }
  )

  void runAutoScheduleGeneration().catch((error) => {
    console.error("[schedule-auto] Catch-up gagal:", error)
  })
}
