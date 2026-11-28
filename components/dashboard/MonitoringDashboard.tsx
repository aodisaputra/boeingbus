  "use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { useSession } from "next-auth/react"
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { Armchair, CalendarDays, ChartNoAxesCombined, Ticket, Wallet } from "lucide-react"
import { DashboardPageHeader, Loading } from "@/components"
import { Badge } from "@/components/shadcn/badge"
import { Button } from "@/components/shadcn/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shadcn/select"
import { useFetch } from "@/hooks/useFetch"
import {
  MONITORING_PALETTE,
  formatCompactRupiah,
  formatRupiah,
  monthShortLabel,
  quarterMonths,
  semesterMonths,
  type MonitoringComposition,
  type MonitoringDashboardResponse,
  type MonitoringDrilldownContext,
  type MonitoringPoint,
} from "@/lib/monitoring"
import MetricCard from "@/components/dashboard/MetricCard"
import MonitoringDrilldownDialog from "@/components/dashboard/MonitoringDrilldownDialog"
import { todayWITA } from "@/lib/wita-date"

type MtmMode = "quarter" | "semester" | "all"
type KpiPeriod = "today" | "week" | "mtd" | "ytd" | "all"

const WEEKDAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"]
const ALL_MONTHS = Array.from({ length: 12 }, (_, index) => index + 1)

function formatDateLabel(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Makassar",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(`${value}T12:00:00+08:00`))
}

function formatShortDateLabel(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Makassar",
    day: "2-digit",
    month: "short",
  }).format(new Date(`${value}T12:00:00+08:00`))
}

function MetricTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null

  return (
    <div className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs shadow-xl">
      <p className="mb-1.5 font-semibold text-gray-900">{label}</p>
      <div className="space-y-1">
        {payload.map((item: any) => (
          <div key={item.dataKey} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-gray-500">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: item.color }} />
              {item.name}
            </span>
            <span className="font-semibold text-gray-800">
              {item.dataKey === "tickets" ? `${Number(item.value)} tiket` : formatRupiah(Number(item.value))}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

function EmptyChart() {
  return (
    <div className="flex h-full items-center justify-center text-xs text-gray-400">
      Belum ada data pada periode ini.
    </div>
  )
}

function Panel({
  title,
  description,
  action,
  children,
  className = "",
}: {
  title: string
  description?: string
  action?: React.ReactNode
  children: React.ReactNode
  className?: string
}) {
  return (
    <section className={`flex h-full flex-col rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5 ${className}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-gray-900">{title}</h2>
          {description && <p className="mt-0.5 text-xs text-gray-500">{description}</p>}
        </div>
        {action}
      </div>
      <div className="mt-4 flex-1">{children}</div>
    </section>
  )
}

function TrendLegend() {
  return (
    <div className="mb-2 flex flex-wrap items-center gap-4 text-[11px] font-medium text-gray-500">
      <span className="inline-flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-sm bg-[#15803d]" />
        Pendapatan
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="h-0.5 w-5 rounded-full bg-[#0f766e]" />
        Tiket Terjual
      </span>
    </div>
  )
}

function RevenueTrendChart({
  data,
  onSelect,
}: {
  data: MonitoringPoint[]
  onSelect: (point: MonitoringPoint) => void
}) {
  if (data.length === 0) return <div className="h-[280px]"><EmptyChart /></div>

  return (
    <div>
      <TrendLegend />
      <div className="monitoring-chart h-[260px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} style={{ outline: "none" }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
            <XAxis dataKey="shortLabel" tick={{ fontSize: 10 }} />
            <YAxis yAxisId="left" tickFormatter={formatCompactRupiah} tick={{ fontSize: 10 }} />
            <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10 }} />
            <Tooltip content={<MetricTooltip />} />
            <Bar
            yAxisId="left"
            dataKey="revenue"
            name="Pendapatan"
            fill="#15803d"
            radius={[6, 6, 0, 0]}
            className="cursor-pointer"
            onClick={(_data: any, index: number) => {
              const point = data[index]
              if (point) onSelect(point)
            }}
          />
          <Line
            yAxisId="right"
            type="monotone"
            dataKey="tickets"
            name="Tiket Terjual"
            stroke="#0f766e"
            strokeWidth={2}
            dot={{ r: 3 }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

function CompositionCard({
  title,
  description,
  periodLabel,
  items,
  onSelect,
}: {
  title: string
  description: string
  periodLabel: string
  items: MonitoringComposition[]
  onSelect: (item: MonitoringComposition) => void
}) {
  const total = items.reduce((sum, item) => sum + item.revenue, 0)
  const topItems = items.slice(0, 6)
  const otherItems = items.slice(6)
  const otherRevenue = otherItems.reduce((sum, item) => sum + item.revenue, 0)
  const chartItems = otherRevenue > 0
    ? [
        ...topItems,
        {
          key: "other",
          label: "Lainnya",
          revenue: otherRevenue,
          tickets: otherItems.reduce((sum, item) => sum + item.tickets, 0),
        },
      ]
    : topItems

  return (
    <Panel
      title={title}
      description={description}
      action={<Badge variant="outline">{periodLabel}</Badge>}
    >
      {chartItems.length === 0 ? (
        <div className="h-[230px]">
          <EmptyChart />
        </div>
      ) : (
        <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-[170px_1fr]">
          <div className="relative h-[210px]">
            <div className="monitoring-chart h-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart style={{ outline: "none" }}>
                  <Pie
                    data={chartItems}
                    dataKey="revenue"
                    nameKey="label"
                    innerRadius={56}
                    outerRadius={82}
                    paddingAngle={2}
                    stroke="#fff"
                    strokeWidth={2}
                  >
                    {chartItems.map((item, index) => (
                      <Cell
                        key={item.key}
                        fill={MONITORING_PALETTE[index % MONITORING_PALETTE.length]}
                        className="cursor-pointer outline-none"
                        onClick={() => onSelect(item)}
                      />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => formatRupiah(Number(value))} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-[9px] font-semibold uppercase tracking-[0.16em] text-gray-400">Total</span>
              <span className="mt-0.5 text-xs font-semibold text-gray-800">{formatCompactRupiah(total)}</span>
            </div>
          </div>

          <div className="space-y-2.5">
            {chartItems.map((item, index) => {
              const percent = total > 0 ? (item.revenue / total) * 100 : 0
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onSelect(item)}
                  className="block w-full rounded-lg px-2 py-1.5 text-left transition hover:bg-green-50/70"
                >
                  <span className="flex items-center justify-between gap-3">
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: MONITORING_PALETTE[index % MONITORING_PALETTE.length] }}
                      />
                      <span className="truncate text-xs font-medium text-gray-700">{item.label}</span>
                    </span>
                    <span className="shrink-0 text-[11px] font-semibold text-gray-800">
                      {formatCompactRupiah(item.revenue)}
                    </span>
                  </span>
                  <span className="mt-1.5 flex items-center gap-2 pl-[18px]">
                    <span className="h-1 flex-1 overflow-hidden rounded-full bg-gray-100">
                      <span
                        className="block h-full rounded-full"
                        style={{
                          width: `${Math.max(percent, 2)}%`,
                          backgroundColor: MONITORING_PALETTE[index % MONITORING_PALETTE.length],
                        }}
                      />
                    </span>
                    <span className="w-10 text-right text-[10px] text-gray-400">{percent.toFixed(1)}%</span>
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      )}
    </Panel>
  )
}

function YtdMatrix({
  points,
  onSelect,
}: {
  points: MonitoringPoint[]
  onSelect: (point: MonitoringPoint) => void
}) {
  const maxRevenue = Math.max(0, ...points.map((point) => point.revenue))

  return (
    <div className="max-h-[310px] overflow-y-auto rounded-xl border border-gray-200">
      <table className="w-full text-left text-xs">
        <thead className="sticky top-0 z-10 bg-gray-50 text-[10px] uppercase tracking-wider text-gray-500">
          <tr>
            <th className="px-3 py-2.5">Bulan</th>
            <th className="px-3 py-2.5 text-right">Pendapatan</th>
            <th className="px-3 py-2.5 text-right">Tiket</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {points.map((point) => (
            <tr
              key={point.key}
              onClick={() => onSelect(point)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault()
                  onSelect(point)
                }
              }}
              tabIndex={0}
              className="cursor-pointer transition hover:bg-green-50/50 focus:bg-green-50/50 focus:outline-none"
              title={`Lihat tiket ${point.label}`}
            >
              <td className="px-3 py-2.5 font-medium text-gray-700">{point.label}</td>
              <td className="px-3 py-2.5 text-right">
                <span className="flex items-center justify-end gap-2">
                  <span className="hidden h-1.5 w-20 overflow-hidden rounded-full bg-gray-100 md:block">
                    <span
                      className="block h-full rounded-full bg-green-600"
                      style={{ width: `${maxRevenue > 0 ? Math.max((point.revenue / maxRevenue) * 100, 2) : 0}%` }}
                    />
                  </span>
                  <span className="font-semibold text-green-700">{formatCompactRupiah(point.revenue)}</span>
                </span>
              </td>
              <td className="px-3 py-2.5 text-right text-gray-600">{point.tickets}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {points.length === 0 && (
        <p className="px-4 py-10 text-center text-xs text-gray-400">Belum ada data tahun ini.</p>
      )}
    </div>
  )
}

export default function MonitoringDashboard() {
  const router = useRouter()
  const { data: session, status } = useSession()
  const today = todayWITA()
  const currentYear = Number(today.slice(0, 4))
  const currentMonth = Number(today.slice(5, 7))
  const currentQuarter = Math.floor((currentMonth - 1) / 3) + 1
  const currentSemester = currentMonth <= 6 ? 1 : 2

  const [kpiPeriod, setKpiPeriod] = useState<KpiPeriod>("mtd")
  const [year, setYear] = useState(currentYear)
  const [mtmMode, setMtmMode] = useState<MtmMode>("all")
  const [period, setPeriod] = useState(currentQuarter)
  const [drilldown, setDrilldown] = useState<MonitoringDrilldownContext | null>(null)

  const { data, loading, error } = useFetch<MonitoringDashboardResponse>("/api/monitoring/dashboard")

  useEffect(() => {
    if (status === "loading") return
    const role = String(session?.user?.role || "")
    if (!session) {
      router.replace("/masuk")
      return
    }
    if (!["ADM", "OPT"].includes(role)) {
      router.replace(role === "STAFF" ? "/dasbor/verifikasi-tiket" : "/masuk")
    }
  }, [session, status, router])

  useEffect(() => {
    if (data?.meta.currentYear) setYear(data.meta.currentYear)
  }, [data?.meta.currentYear])

  const selectedMonths = useMemo(() => {
    if (mtmMode === "all") return ALL_MONTHS
    return mtmMode === "quarter" ? quarterMonths(period) : semesterMonths(period)
  }, [mtmMode, period])

  const mtmPoints = useMemo(() => {
    if (!data) return []
    return selectedMonths
      .map((month) =>
        data.monthly.find(
          (point) => point.key === `${year}-${String(month).padStart(2, "0")}`
        )
      )
      .filter((point): point is MonitoringPoint => Boolean(point))
  }, [data, selectedMonths, year])

  const kpi = data?.kpi[kpiPeriod]
  const composition = data?.composition[kpiPeriod]
  const kpiPeriodLabel = !data
    ? ""
    : kpiPeriod === "today"
      ? formatDateLabel(data.meta.todayStart)
      : kpiPeriod === "week"
        ? `${formatShortDateLabel(data.meta.weekStart)}–${formatShortDateLabel(data.meta.weekEnd)}`
        : kpiPeriod === "mtd"
          ? `${formatShortDateLabel(data.meta.monthStart)}–${formatShortDateLabel(data.meta.monthEnd)}`
          : kpiPeriod === "ytd"
            ? `Jan–${monthShortLabel(data.meta.currentMonth)} ${data.meta.currentYear}`
            : "Semua Periode"
  const kpiPeriodDescription =
    kpiPeriod === "all" ? "Semua Periode" : `Periode ${kpiPeriodLabel}`
  const kpiRange = !data || kpiPeriod === "all"
    ? null
    : kpiPeriod === "today"
      ? { startDate: data.meta.todayStart, endDate: data.meta.todayEnd }
      : kpiPeriod === "week"
        ? { startDate: data.meta.weekStart, endDate: data.meta.weekEnd }
        : kpiPeriod === "mtd"
          ? { startDate: data.meta.monthStart, endDate: data.meta.monthEnd }
          : { startDate: data.meta.ytdStart, endDate: data.meta.ytdEnd }
  const calendarMax = Math.max(0, ...(data?.calendar || []).map((item) => item.revenue))
  const calendarOffset = data
    ? (new Date(Date.UTC(data.meta.currentYear, data.meta.currentMonth - 1, 1)).getUTCDay() + 6) % 7
    : 0

  const openPoint = (title: string, point: MonitoringPoint) => {
    setDrilldown({
      title,
      startDate: point.startDate,
      endDate: point.endDate,
    })
  }

  const openKpi = () => {
    if (!data) return
    if (!kpiRange) {
      setDrilldown({
        title: "Tiket PAID · Semua Periode",
        allPeriod: true,
      })
      return
    }
    setDrilldown({
      title: `Tiket PAID · ${kpiPeriodLabel}`,
      startDate: kpiRange.startDate,
      endDate: kpiRange.endDate,
    })
  }

  const openComposition = (item: MonitoringComposition, kind: "route" | "unit") => {
    if (!data) return
    setDrilldown({
      title: `${kind === "route" ? "Rute" : "Unit"} ${item.label} · ${kpiPeriodLabel}`,
      ...(kpiRange
        ? { startDate: kpiRange.startDate, endDate: kpiRange.endDate }
        : { allPeriod: true }),
      route: kind === "route" ? item.key : undefined,
      busId: kind === "unit" ? item.key : undefined,
    })
  }

  const changeMtmMode = (mode: MtmMode) => {
    setMtmMode(mode)
    if (mode === "quarter") setPeriod(currentQuarter)
    if (mode === "semester") setPeriod(currentSemester)
  }

  if (status === "loading" || (loading && !data)) {
    return <Loading label="Memuat dasbor performa..." />
  }

  if (!session || !["ADM", "OPT"].includes(String(session.user.role))) return null

  if (error && !data) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
        {error}
      </div>
    )
  }

  if (!data || !kpi || !composition) return null

  const periodLabel =
    mtmMode === "all"
      ? `Semua Bulan ${year}`
      : mtmMode === "quarter"
        ? `Kuartal ${period} · ${monthShortLabel(selectedMonths[0])}–${monthShortLabel(selectedMonths[selectedMonths.length - 1])} ${year}`
        : `Semester ${period} · ${monthShortLabel(selectedMonths[0])}–${monthShortLabel(selectedMonths[selectedMonths.length - 1])} ${year}`

  return (
    <section className="space-y-5">
      <DashboardPageHeader
        title="Dasbor Performa"
        description="Ringkasan pendapatan kotor dan tiket terjual."
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold text-gray-900">Ringkasan Kinerja</h2>
          <p className="mt-0.5 max-w-2xl text-xs text-gray-500">{kpiPeriodDescription} · Berdasarkan tanggal pembayaran.</p>
        </div>
        <div className="-mx-1 flex w-full touch-pan-x gap-1 overflow-x-auto rounded-2xl border border-gray-200 bg-white p-1.5 shadow-sm sm:mx-0 sm:w-fit">
          {[
            { id: "today" as const, label: "Hari Ini" },
            { id: "week" as const, label: "Pekan Ini" },
            { id: "mtd" as const, label: "Bulan Ini" },
            { id: "ytd" as const, label: "Tahun Ini" },
            { id: "all" as const, label: "Semua Periode" },
          ].map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => setKpiPeriod(option.id)}
              aria-pressed={kpiPeriod === option.id}
              className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                kpiPeriod === option.id
                  ? "bg-gradient-to-tr from-green-600 via-green-700 to-green-900 text-white shadow-sm shadow-green-700/20"
                  : "text-gray-500 hover:bg-green-50 hover:text-green-800"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:gap-4 xl:grid-cols-4">
        <div className="col-span-1">
          <MetricCard
            label="Total Pendapatan"
            value={formatRupiah(kpi.revenue)}
            valueCompact={formatCompactRupiah(kpi.revenue)}
            helper="Tiket PAID berdasarkan tanggal pembayaran."
            icon={Wallet}
            tone="green"
            onClick={openKpi}
          />
        </div>
        <div className="col-span-1">
          <MetricCard
            label="Tiket Terjual"
            value={Number(kpi.tickets).toLocaleString("id-ID")}
            helper="Tiket PAID berdasarkan tanggal pembayaran."
            icon={Ticket}
            onClick={openKpi}
          />
        </div>
        <div className="col-span-1">
          <MetricCard
            label="Potensi Penjualan"
            value={formatRupiah(data.potential.revenue)}
            valueCompact={formatCompactRupiah(data.potential.revenue)}
            helper={`${data.potential.schedules} jadwal aktif · kursi tersedia × harga.`}
            icon={ChartNoAxesCombined}
            tone="orangeSolid"
          />
        </div>
        <div className="col-span-1">
          <MetricCard
            label="Potensi Tiket Terjual"
            value={Number(data.potential.tickets).toLocaleString("id-ID")}
            helper="Total kursi tersedia pada seluruh jadwal OPEN."
            icon={Armchair}
            tone="orange"
          />
        </div>

        <div className="col-span-2 lg:col-span-1 xl:col-span-2">
          <CompositionCard
            title="Pendapatan per Rute"
            description="Kontribusi rute terhadap pendapatan."
            periodLabel={kpiPeriodLabel}
            items={composition.byRoute}
            onSelect={(item) => openComposition(item, "route")}
          />
        </div>
        <div className="col-span-2 lg:col-span-1 xl:col-span-2">
          <CompositionCard
            title="Pendapatan per Unit"
            description="Kontribusi unit bus terhadap pendapatan."
            periodLabel={kpiPeriodLabel}
            items={composition.byUnit}
            onSelect={(item) => openComposition(item, "unit")}
          />
        </div>

        <div className="col-span-2 lg:col-span-1 xl:col-span-2">
          <Panel
            title="Pendapatan Tahunan"
            description="Pendapatan dan tiket per tahun."
            action={<Badge variant="outline">5 Tahun Terakhir</Badge>}
          >
            <RevenueTrendChart
              data={data.yoy}
              onSelect={(point) => openPoint(`Tiket PAID · ${point.label}`, point)}
            />
          </Panel>
        </div>

        <div className="col-span-2 lg:col-span-1 xl:col-span-2">
          <Panel
            title="Pendapatan Bulanan"
            description="Pendapatan dan tiket per bulan."
            action={
              <Select value={String(year)} onValueChange={(value) => setYear(Number(value))}>
                <SelectTrigger className="h-9 w-24">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {data.meta.years.map((option) => (
                    <SelectItem key={option} value={String(option)}>{option}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            }
          >
            <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-gray-100 bg-gray-50/70 p-2">
              <Button
                type="button"
                size="sm"
                variant={mtmMode === "all" ? "default" : "outline"}
                onClick={() => changeMtmMode("all")}
              >
                Semua Bulan
              </Button>
              <Button
                type="button"
                size="sm"
                variant={mtmMode === "quarter" ? "default" : "outline"}
                onClick={() => changeMtmMode("quarter")}
              >
                Kuartal
              </Button>
              <Button
                type="button"
                size="sm"
                variant={mtmMode === "semester" ? "default" : "outline"}
                onClick={() => changeMtmMode("semester")}
              >
                Semester
              </Button>
              {mtmMode !== "all" && (
                <Select value={String(period)} onValueChange={(value) => setPeriod(Number(value))}>
                  <SelectTrigger className="h-9 w-36">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(mtmMode === "quarter" ? [1, 2, 3, 4] : [1, 2]).map((option) => (
                      <SelectItem key={option} value={String(option)}>
                        {mtmMode === "quarter" ? `Kuartal ${option}` : `Semester ${option}`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
            <p className="mb-2 text-[11px] font-medium text-gray-500">{periodLabel}</p>
            <RevenueTrendChart
              data={mtmPoints}
              onSelect={(point) => openPoint(`Tiket PAID · ${point.label}`, point)}
            />
          </Panel>
        </div>

        <div className="col-span-2 lg:col-span-1 xl:col-span-2">
          <Panel
            title="Pendapatan Tahun Berjalan"
            description="Pendapatan dan tiket per bulan."
            action={<Badge variant="outline">Tahun Ini</Badge>}
          >
            <YtdMatrix
              points={data.ytd}
              onSelect={(point) => openPoint(`Tiket PAID · ${point.label}`, point)}
            />
          </Panel>
        </div>

        <div className="col-span-2 lg:col-span-1 xl:col-span-2">
          <Panel
            title="Pendapatan Bulan Berjalan"
            description={`Pendapatan harian ${data.meta.monthLabel}.`}
            action={
              <div className="flex items-center gap-1.5 text-[9px] text-gray-400">
                <span>Rendah</span>
                <span className="h-1.5 w-10 rounded-full bg-gradient-to-r from-green-100 to-green-700" />
                <span>Tinggi</span>
              </div>
            }
          >
            <div className="grid grid-cols-7 gap-0.5 sm:gap-1">
              {WEEKDAYS.map((day) => (
                <div key={day} className="py-1 text-center text-[9px] font-semibold uppercase tracking-wider text-gray-400">
                  {day}
                </div>
              ))}
              {Array.from({ length: calendarOffset }).map((_, index) => (
                <div key={`empty-${index}`} className="min-h-[54px] rounded-lg bg-gray-50/50 sm:min-h-[64px]" />
              ))}
              {data.calendar.map((item) => {
                const ratio = calendarMax > 0 ? item.revenue / calendarMax : 0
                const background =
                  item.revenue > 0
                    ? `rgba(21, 128, 61, ${0.08 + ratio * 0.5})`
                    : "#f8fafc"
                return (
                  <button
                    key={item.dateKey}
                    type="button"
                    onClick={() =>
                      setDrilldown({
                        title: `Tiket PAID · ${item.day} ${data.meta.monthLabel}`,
                        startDate: item.dateKey,
                        endDate: item.dateKey,
                      })
                    }
                    className="min-h-[54px] rounded-lg border border-white/70 p-1.5 text-left transition hover:scale-[1.02] hover:border-green-400 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-green-600/15 sm:min-h-[64px]"
                    style={{ backgroundColor: background }}
                    title={`${formatRupiah(item.revenue)} · ${item.tickets} tiket`}
                  >
                    <span className={`text-[10px] font-semibold ${ratio > 0.45 ? "text-white" : "text-gray-700"}`}>
                      {item.day}
                    </span>
                    <span className={`mt-1 block text-[9px] font-semibold ${ratio > 0.45 ? "text-white" : "text-gray-600"}`}>
                      {item.revenue > 0 ? formatCompactRupiah(item.revenue) : "-"}
                    </span>
                    <span className={`mt-0.5 block text-[8px] ${ratio > 0.45 ? "text-green-50" : "text-gray-400"}`}>
                      {item.tickets > 0 ? `${item.tickets} tiket` : "—"}
                    </span>
                  </button>
                )
              })}
            </div>
          </Panel>
        </div>
      </div>

      <MonitoringDrilldownDialog context={drilldown} onClose={() => setDrilldown(null)} />
    </section>
  )
}
