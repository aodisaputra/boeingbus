"use client"

import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { useEffect, type ReactNode } from "react"
import { useSession } from "next-auth/react"
import {
  Armchair,
  ArrowLeft,
  Bus,
  CalendarDays,
  History,
  Ticket,
  Users,
  TrendingUp,
  Wallet,
  Target
} from "lucide-react"
import { useFetch } from "@/hooks/useFetch"
import { Loading } from "@/components"
import HistoryTimeline from "@/components/dashboard/HistoryTimeline"
import SeatMapReadOnly from "@/components/booking/SeatMapReadOnly"
import ScheduleDiscountBadge from "@/components/booking/ScheduleDiscountBadge"
import type { ScheduleSeatView } from "@/components/booking/SeatPicker"
import { Badge } from "@/components/shadcn/badge"
import { Button } from "@/components/shadcn/button"
import {
  getClosedReasonLabel,
  getScheduleStatusMeta,
} from "@/lib/schedule-status"
import {
  getActorName,
  getActorTypeBadge,
  getActorTypeLabel,
  getHistoryActionLabel,
} from "@/lib/history-meta"
import { formatWitaDateTime } from "@/utils/converter"

type StatusActor = {
  id: string
  name: string
  fullName: string | null
  email: string | null
  role?: { code: string } | null
}

type ScheduleHistory = {
  id: string
  action: string
  actorType: string
  notes: string | null
  availabilityStatus: string | null
  createdAt: string
  actor: StatusActor | null
}

type ScheduleDetail = {
  id: string
  departureTime: string
  arrivalTime: string
  price: number
  basePrice: number
  discountPercent: number
  seat_available: number
  seat_total: number
  seat_sold: number
  availabilityStatus: "OPEN" | "CLOSED"
  closedReason: string | null
  createdAt: string
  updatedAt: string
  departureCity: { id: string; name: string }
  arrivalCity: { id: string; name: string }
  bus: {
    id: string
    name: string
    seat_capacity: number
    facilities: { facility: { id: string; name: string } }[]
  }
  staff: {
    staff: { id: string; name: string; fullName: string | null; email: string | null }
    assignedBy?: { id: string; name: string; fullName: string | null } | null
  }[]
  histories: ScheduleHistory[]
}

function InfoField({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
        {label}
      </p>
      <p className="mt-1 text-sm font-semibold text-gray-900">{value}</p>
    </div>
  )
}

export default function ScheduleDetailPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const { data: session, status } = useSession()
  const { data, loading } = useFetch<{ data: ScheduleDetail | null }>(`/api/schedules/${id}`)
  const { data: seatData, loading: seatsLoading } = useFetch<{
    data: { seats: ScheduleSeatView[] }
  }>(`/api/schedules/${id}/seats`)
  const schedule = data?.data

  useEffect(() => {
    if (status === "loading") return
    const role = String(session?.user?.role || "")
    if (!session || !["ADM", "OPT"].includes(role)) {
      router.replace("/dasbor")
    }
  }, [session, status, router])

  if (status === "loading" || loading) return <Loading label="Memuat detail jadwal..." />
  if (!schedule) {
    return (
      <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center text-sm text-gray-500">
        Jadwal tidak ditemukan.
      </div>
    )
  }

  const histories = schedule.histories || []
  const staff = schedule.staff || []
  const seats = seatData?.data?.seats || []
  const passengerSeats = seats.filter((seat) => seat.kind === "PASSENGER")
  const scheduleStatus = getScheduleStatusMeta(schedule.availabilityStatus)
  const closedReason = getClosedReasonLabel(schedule.closedReason)
  const soldPercent =
    schedule.seat_total > 0
      ? Math.min(100, Math.round((schedule.seat_sold / schedule.seat_total) * 100))
      : 0
  const potentialRevenue = schedule.seat_available * schedule.price
  const realizedRevenue = schedule.seat_sold * schedule.price
  const targetRevenue = schedule.seat_total * schedule.price
  const historyItems = histories.map((history) => ({
    id: history.id,
    actionLabel: getHistoryActionLabel(history.action),
    createdAtLabel: `${formatWitaDateTime(history.createdAt)} WITA`,
    actorName: getActorName(history.actor, history.actorType),
    actorTypeLabel: getActorTypeLabel(history.actorType),
    actorTypeClassName: getActorTypeBadge(history.actorType),
    actorRole: history.actor?.role?.code,
    notes: history.notes,
    badges: [
      ...(history.availabilityStatus
        ? [{
            label: getScheduleStatusMeta(history.availabilityStatus).label,
            className: getScheduleStatusMeta(history.availabilityStatus).className,
          }]
        : []),
    ],
    details: [],
  }))

  return (
    <section className="space-y-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <Button asChild variant="outline" size="sm" className="mb-3">
            <Link href="/dasbor/jadwal">
              <ArrowLeft className="h-3.5 w-3.5" />
              Kembali
            </Link>
          </Button>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
            Detail Jadwal
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-gray-900">
            {schedule.departureCity.name} → {schedule.arrivalCity.name}
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            {schedule.bus.name} · {formatWitaDateTime(schedule.departureTime)} WITA
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-5">
          <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-gray-900">
              <CalendarDays className="h-4 w-4 text-green-700" />
              Informasi Perjalanan
            </h2>

            <div className="mt-4 flex flex-wrap gap-4">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">Status Jadwal</p>
                <Badge variant="outline" className={`mt-1 ${scheduleStatus.className}`}>
                  {scheduleStatus.label}
                </Badge>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <InfoField label="Berangkat" value={`${formatWitaDateTime(schedule.departureTime)} WITA`} />
              <InfoField label="Kedatangan" value={`${formatWitaDateTime(schedule.arrivalTime)} WITA`} />
              <InfoField label="Harga Dasar" value={`Rp ${schedule.basePrice.toLocaleString("id-ID")}`} />
              <InfoField label="Diskon" value={`${schedule.discountPercent}%`} />
              <InfoField
                label="Harga Final"
                value={
                  <span className="flex items-center gap-1.5">
                    <span>Rp {schedule.price.toLocaleString("id-ID")}</span>
                    <ScheduleDiscountBadge percent={schedule.discountPercent} />
                  </span>
                }
              />
            </div>

            <div className="mt-5 border-t border-gray-100 pt-4">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-gray-900">
                <Bus className="h-3.5 w-3.5 text-green-700" />
                Armada
              </h3>

              <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <InfoField label="Unit Bus" value={schedule.bus.name} />
                <InfoField
                  label="Kapasitas"
                  value={`${schedule.bus.seat_capacity} kursi`}
                />
              </div>

              {/* Fasilitas */}
              <div className="mt-4">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                  Fasilitas
                </p>

                <div className="mt-2 flex flex-wrap gap-1">
                  {schedule.bus.facilities.length > 0 ? (
                    schedule.bus.facilities.map(({ facility }, index) => (
                      <span
                        key={facility.id ?? index}
                        className="rounded-md border border-gray-200 bg-gray-50 px-2 py-1 text-[10px] font-medium text-gray-600"
                      >
                        {facility.name}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-gray-400">Belum ada fasilitas.</span>
                  )}
                </div>
              </div>

              <div className="mt-4 border-t border-gray-100 pt-3">
                <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                  Kernet ({staff.length})
                </p>

                <div className="divide-y divide-gray-100">
                  {staff.length > 0 ? (
                    staff.map((item) => (
                      <div
                        key={item.staff.id}
                        className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
                      >
                        <div className="min-w-0">
                          <p className="break-words text-sm font-semibold text-gray-900">
                            {item.staff.fullName || item.staff.name}
                          </p>
                        </div>

                        <p className="break-words text-xs text-gray-400 sm:text-right">
                          Ditugaskan oleh{" "}
                          <span className="font-medium text-gray-600">
                            {item.assignedBy?.fullName ||
                              item.assignedBy?.name ||
                              "Operator"}
                          </span>
                        </p>
                      </div>
                    ))
                  ) : (
                    <p className="py-3 text-xs text-gray-400">
                      Belum ada kernet ditugaskan.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-gray-900">
              <History className="h-4 w-4 text-green-700" />
              Riwayat Jadwal
            </h2>
            <HistoryTimeline items={historyItems} emptyLabel="Belum ada riwayat jadwal." />
          </div>
        </div>

        <aside className="space-y-4 xl:sticky xl:top-24 xl:self-start">
          <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-gray-900">
              <Ticket className="h-4 w-4 text-green-700" />
              Pencapaian Penjualan
            </h2>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-gray-50 px-2 py-2.5">
                <p className="text-[10px] uppercase tracking-wide text-gray-400">Total</p>
                <p className="text-lg font-semibold text-gray-900">{schedule.seat_total}</p>
              </div>
              <div className="rounded-xl bg-green-50 px-2 py-2.5">
                <p className="text-[10px] uppercase tracking-wide text-green-700">Terjual</p>
                <p className="text-lg font-semibold text-green-800">{schedule.seat_sold}</p>
              </div>
              <div className="rounded-xl bg-orange-50 px-2 py-2.5">
                <p className="text-[10px] uppercase tracking-wide text-orange-700">Tersedia</p>
                <p className="text-lg font-semibold text-orange-800">{schedule.seat_available}</p>
              </div>
            </div>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-gray-100">
              <div className="h-full rounded-full bg-green-600" style={{ width: `${soldPercent}%` }} />
            </div>
            <p className="mt-1.5 text-right text-[10px] text-gray-400">{soldPercent}% terjual</p>

            <div className="mt-5 space-y-3">
              {/* Target Revenue */}
              <div className="rounded-xl border border-gray-200 bg-white p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-gray-600">
                      <Target className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                        Total Penjualan
                      </p>
                      <p className="mt-0.5 text-[10px] text-gray-400">
                        Jika seluruh kursi terjual
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-gray-100 px-2.5 py-1 text-[10px] font-semibold text-gray-600">
                    {schedule.seat_total} kursi
                  </span>
                </div>

                <p className="mt-3 text-xl font-bold tracking-tight text-gray-900">
                  Rp {targetRevenue.toLocaleString("id-ID")}
                </p>
              </div>

              {/* Realisasi Revenue */}
              <div className="rounded-xl border border-emerald-200 bg-white p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                      <Wallet className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700">
                        Realisasi Penjualan
                      </p>
                      <p className="mt-0.5 text-[10px] text-emerald-600">
                        Pendapatan dari tiket terjual
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700">
                    {schedule.seat_sold} kursi
                  </span>
                </div>

                <p className="mt-3 text-xl font-bold tracking-tight text-emerald-800">
                  Rp {realizedRevenue.toLocaleString("id-ID")}
                </p>
              </div>

              {/* Potensi Revenue */}
              <div className="rounded-xl border border-orange-200 bg-white p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-orange-50 text-orange-700">
                      <TrendingUp className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-orange-700">
                        Potensi Penjualan
                      </p>
                      <p className="mt-0.5 text-[10px] text-orange-500">
                        Pendapatan dari kursi tersedia
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-orange-50 px-2.5 py-1 text-[10px] font-semibold text-orange-700">
                    {schedule.seat_available} kursi
                  </span>
                </div>

                <p className="mt-3 text-xl font-bold tracking-tight text-orange-800">
                  Rp {potentialRevenue.toLocaleString("id-ID")}
                </p>
              </div>
            </div>
            <p className="mt-3 text-[10px] leading-relaxed text-gray-400">
              Dihitung dari harga tiket saat ini: Rp {schedule.price.toLocaleString("id-ID")}.
            </p>
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-gray-900">
                <Armchair className="h-4 w-4 text-green-700" />
                Preview Kursi
              </h2>
              <p className="text-[11px] text-gray-500">{passengerSeats.length} kursi</p>
            </div>
            <div className="mt-4">
              {seatsLoading ? (
                <Loading label="Memuat kursi..." />
              ) : (
                <SeatMapReadOnly seats={seats} compact />
              )}
            </div>
          </div>
        </aside>
      </div>
    </section>
  )
}
