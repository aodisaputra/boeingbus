export const SCHEDULE_WEEKDAYS = [
  { dayOfWeek: 1, label: "Senin" },
  { dayOfWeek: 2, label: "Selasa" },
  { dayOfWeek: 3, label: "Rabu" },
  { dayOfWeek: 4, label: "Kamis" },
  { dayOfWeek: 5, label: "Jumat" },
  { dayOfWeek: 6, label: "Sabtu" },
  { dayOfWeek: 7, label: "Minggu" },
] as const

export type ScheduleWeekdayDiscount = {
  dayOfWeek: number
  label: string
  percent: number
}

const WITA_WEEKDAY_MAP: Record<string, number> = {
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
  Sun: 7,
}

export function getWitaWeekday(departureTime: Date | string): number {
  const value = departureTime instanceof Date ? departureTime : new Date(departureTime)
  if (Number.isNaN(value.getTime())) {
    throw new Error("Waktu keberangkatan tidak valid.")
  }

  const weekday = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    timeZone: "Asia/Makassar",
  }).format(value)

  return WITA_WEEKDAY_MAP[weekday] || 1
}

export function validateDiscountPercent(value: unknown): number {
  const percent = Number(value)
  if (!Number.isInteger(percent) || percent < 0 || percent > 99) {
    throw new Error("Diskon harus berupa angka bulat 0 sampai 99 persen.")
  }
  return percent
}

export function calculateDiscountPercent({
  departureTime,
  discounts,
}: {
  departureTime: Date | string
  discounts: Pick<ScheduleWeekdayDiscount, "dayOfWeek" | "percent">[]
}) {
  const dayOfWeek = getWitaWeekday(departureTime)
  const discount = discounts.find((item) => item.dayOfWeek === dayOfWeek)
  return validateDiscountPercent(discount?.percent ?? 0)
}

export function calculateSchedulePricing({
  basePrice,
  departureTime,
  discounts,
}: {
  basePrice: number
  departureTime: Date | string
  discounts: Pick<ScheduleWeekdayDiscount, "dayOfWeek" | "percent">[]
}) {
  const normalizedBasePrice = Math.round(Number(basePrice))
  if (!Number.isFinite(normalizedBasePrice) || normalizedBasePrice <= 0) {
    throw new Error("Harga dasar tiket harus lebih dari 0.")
  }

  const discountPercent = calculateDiscountPercent({ departureTime, discounts })
  const price = Math.round(
    (normalizedBasePrice * (100 - discountPercent)) / 100
  )

  if (price <= 0) {
    throw new Error("Harga tiket setelah diskon harus lebih dari 0.")
  }

  return {
    basePrice: normalizedBasePrice,
    discountPercent,
    price,
  }
}
