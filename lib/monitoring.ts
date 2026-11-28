export const MONITORING_PALETTE = [
  "#166534",
  "#0f766e",
  "#15803d",
  "#0d9488",
  "#16a34a",
  "#14b8a6",
  "#22c55e",
  "#2dd4bf",
  "#4ade80",
  "#5eead4",
  "#86efac",
  "#99f6e4",
]

export const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
]

export const MONTHS_LONG = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
]

export type MonitoringPoint = {
  key: string
  label: string
  shortLabel: string
  startDate: string
  endDate: string
  revenue: number
  tickets: number
}

export type MonitoringComposition = {
  key: string
  label: string
  revenue: number
  tickets: number
}

export type MonitoringCalendarDay = {
  dateKey: string
  day: number
  revenue: number
  tickets: number
}

export type MonitoringKpi = {
  revenue: number
  tickets: number
}

export type MonitoringPotential = {
  revenue: number
  tickets: number
  schedules: number
}

export type MonitoringCompositionSet = {
  byRoute: MonitoringComposition[]
  byUnit: MonitoringComposition[]
}

export type MonitoringDashboardResponse = {
  meta: {
    today: string
    currentYear: number
    currentMonth: number
    todayStart: string
    todayEnd: string
    weekStart: string
    weekEnd: string
    monthStart: string
    monthEnd: string
    ytdStart: string
    ytdEnd: string
    monthLabel: string
    years: number[]
  }
  kpi: {
    today: MonitoringKpi
    week: MonitoringKpi
    mtd: MonitoringKpi
    ytd: MonitoringKpi
    all: MonitoringKpi
  }
  composition: {
    today: MonitoringCompositionSet
    week: MonitoringCompositionSet
    mtd: MonitoringCompositionSet
    ytd: MonitoringCompositionSet
    all: MonitoringCompositionSet
  }
  potential: MonitoringPotential
  yoy: MonitoringPoint[]
  monthly: MonitoringPoint[]
  ytd: MonitoringPoint[]
  calendar: MonitoringCalendarDay[]
}

export type MonitoringDrilldownTicket = {
  id: string
  ticketCode: string
  passengerName: string | null
  seatName: string | null
  price: number
  status: string
  bookingId: string
  bookingCode: string
  bookingName: string
  bookingPhone: string
  paidAt: string | null
  paymentMethod: string | null
  route: string
  unit: string
  departureTime: string
  arrivalTime: string
}

export type MonitoringDrilldownContext = {
  title: string
  startDate?: string
  endDate?: string
  allPeriod?: boolean
  route?: string
  busId?: string
}

export function formatRupiah(value: number) {
  return `Rp ${Number(value || 0).toLocaleString("id-ID")}`
}

export function formatCompactRupiah(value: number) {
  const amount = Number(value || 0)
  if (amount >= 1_000_000_000) return `Rp ${(amount / 1_000_000_000).toFixed(1)}M`
  if (amount >= 1_000_000) return `Rp ${(amount / 1_000_000).toFixed(1)}jt`
  if (amount >= 1_000) return `Rp ${(amount / 1_000).toFixed(0)}rb`
  return `Rp ${amount}`
}

export function monthLabel(year: number, month: number) {
  return `${MONTHS_LONG[month - 1]} ${year}`
}

export function monthShortLabel(month: number) {
  return MONTHS_SHORT[month - 1]
}

export function monthDateRange(year: number, month: number) {
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate()
  return {
    startDate: `${year}-${String(month).padStart(2, "0")}-01`,
    endDate: `${year}-${String(month).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`,
    lastDay,
  }
}

export function quarterMonths(quarter: number) {
  const start = (quarter - 1) * 3 + 1
  return [start, start + 1, start + 2]
}

export function semesterMonths(semester: number) {
  const start = semester === 1 ? 1 : 7
  return [start, start + 1, start + 2, start + 3, start + 4, start + 5]
}

export function quarterDateRange(year: number, quarter: number) {
  const months = quarterMonths(quarter)
  const last = monthDateRange(year, months[months.length - 1])
  return {
    startDate: `${year}-${String(months[0]).padStart(2, "0")}-01`,
    endDate: last.endDate,
  }
}

export function semesterDateRange(year: number, semester: number) {
  const months = semesterMonths(semester)
  const last = monthDateRange(year, months[months.length - 1])
  return {
    startDate: `${year}-${String(months[0]).padStart(2, "0")}-01`,
    endDate: last.endDate,
  }
}
