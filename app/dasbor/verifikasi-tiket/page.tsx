"use client"

import Link from "next/link"
import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { useSession } from "next-auth/react"
import {
  ArrowRight,
  Bus,
  CalendarDays,
  MapPin,
  Search,
  ShieldCheck,
  Ticket,
  Users,
} from "lucide-react"
import { toast } from "sonner"
import api from "@/lib/axios"
import { useFetch } from "@/hooks/useFetch"
import { Loading, RefreshButton, SortControl } from "@/components"
import MetricCard from "@/components/dashboard/MetricCard"
import { Badge } from "@/components/shadcn/badge"
import { Button } from "@/components/shadcn/button"
import { Input } from "@/components/shadcn/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/shadcn/select"

type StaffSchedule = {
  id: string
  departureTime: string
  arrivalTime: string
  availabilityStatus: string
  verificationWindow?: {
    opensAt: string
    closesAt: string
    isOpen: boolean
  }
  bus: { name: string }
  departureCity: { name: string }
  arrivalCity: { name: string }
  assignedBy?: { name: string; fullName?: string | null } | null
  bookingCount?: number
  stats: {
    bookingCount: number
    passengerCount: number
    verified: number
    expired: number
    needsVerification: number
  }
  bookings: {
    id: string
    bookingCode: string
    name: string
    totalPeople: number
    status: string
    passengers: { name: string }[]
  }[]
}

function fmtDateTime(value: string) {
  return new Date(value).toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Makassar",
  })
}

export default function StaffSchedulePage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const [scope, setScope] = useState("today")
  const [search, setSearch] = useState("")
  const [searching, setSearching] = useState(false)
  const [sortBy, setSortBy] = useState("departureTime")
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc")

  const { data, loading, refetch } = useFetch<{ data: StaffSchedule[] }>(
    "/api/staff/schedules",
    { scope, sortBy, sortDir }
  )

  useEffect(() => {
    if (status === "loading") return
    if (!session || session.user.role !== "STAFF") {
      router.replace("/dasbor")
    }
  }, [session, status, router])

  const schedules = data?.data ?? []
  const totals = useMemo(
    () =>
      schedules.reduce(
        (acc, schedule) => ({
          schedules: acc.schedules + 1,
          bookings: acc.bookings + schedule.stats.bookingCount,
          passengers: acc.passengers + schedule.stats.passengerCount,
          verified: acc.verified + schedule.stats.verified,
          expired: acc.expired + schedule.stats.expired,
          needsVerification:
            acc.needsVerification + schedule.stats.needsVerification,
        }),
        {
          schedules: 0,
          bookings: 0,
          passengers: 0,
          verified: 0,
          expired: 0,
          needsVerification: 0,
        }
      ),
    [schedules]
  )

  async function handleSearch(event: React.FormEvent) {
    event.preventDefault()
    if (!search.trim()) {
      toast.error("Masukkan kode booking atau tiket.")
      return
    }
    setSearching(true)
    try {
      const response = await api.get("/api/staff/search", {
        params: { code: search.trim() },
      })
      const result = response.data?.data
      router.push(
        `/dasbor/verifikasi-tiket/jadwal/${result.scheduleId}/pemesanan/${result.bookingId}`
      )
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Booking tidak ditemukan.")
    } finally {
      setSearching(false)
    }
  }

  if (status === "loading") return <Loading label="Memeriksa sesi..." />
  if (!session || session.user.role !== "STAFF") return null

  return (
    <section className="space-y-6">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-gray-400">
            Portal Kernet
          </p>
          <h1 className="mt-1 text-xl font-semibold text-gray-900 sm:text-2xl">
            Jadwal yang Ditugaskan
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Halo {session.user.fullName || session.user.name}. Berikut jadwal yang
            diberikan operator kepada Anda.
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end sm:gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <Select value={scope} onValueChange={setScope}>
              <SelectTrigger className="w-36"><SelectValue placeholder="Rentang jadwal" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="today">Hari Ini</SelectItem>
                <SelectItem value="upcoming">Akan Datang</SelectItem>
                <SelectItem value="all">Semua</SelectItem>
              </SelectContent>
            </Select>
            <SortControl
              label="Tanggal & waktu"
              direction={sortDir}
              ascLabel="Paling awal"
              descLabel="Paling akhir"
              onChange={setSortDir}
            />
          </div>
          <div className="flex items-center gap-2 border-t border-gray-100 pt-3 sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0">
            <RefreshButton onClick={() => refetch()} loading={loading} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-5">
        {[
          { label: "Jadwal", value: totals.schedules, helper: "Jadwal yang ditugaskan kepada Anda.", icon: CalendarDays, tone: "green" as const },
          { label: "Penumpang", value: totals.passengers, helper: "Total penumpang pada jadwal Anda.", icon: Users, tone: "orange" as const },
          { label: "Butuh Verifikasi", value: totals.needsVerification, helper: "Tiket PAID yang masih ISSUED.", icon: Ticket, tone: "orange" as const },
          { label: "Diverifikasi", value: totals.verified, helper: "Tiket yang sudah digunakan.", icon: ShieldCheck, tone: "green" as const },
          { label: "Kedaluwarsa", value: totals.expired, helper: "Tiket yang melewati waktu kedatangan.", icon: Ticket, tone: "orange" as const },
        ].map((item) => (
          <MetricCard
            key={item.label}
            label={item.label}
            value={item.value.toLocaleString("id-ID")}
            helper={item.helper}
            icon={item.icon}
            tone={item.tone}
          />
        ))}
      </div>

      <form
        onSubmit={handleSearch}
        className="flex flex-col gap-2 rounded-2xl border border-gray-200 bg-white p-4 sm:flex-row"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value.toUpperCase())}
            placeholder="Cari kode booking atau kode tiket..."
            className="h-11 bg-gray-50 pl-10 font-mono focus:bg-white"
          />
        </div>
        <Button type="submit" loading={searching} className="h-11">
          Cari Booking
        </Button>
      </form>

      {loading ? (
        <Loading />
      ) : schedules.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-12 text-center">
          <CalendarDays className="mx-auto h-8 w-8 text-gray-300" />
          <p className="mt-3 text-sm font-semibold text-gray-600">
            Belum ada jadwal yang ditugaskan.
          </p>
          <p className="mt-1 text-xs text-gray-400">
            Hubungi operator jika Anda seharusnya bertugas pada jadwal tertentu.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {schedules.map((schedule) => (
            <Link
              key={schedule.id}
              href={`/dasbor/verifikasi-tiket/jadwal/${schedule.id}`}
              className="block rounded-2xl border border-gray-200 bg-white p-4 transition hover:border-green-300 hover:shadow-md sm:p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-semibold text-gray-900">
                      {schedule.departureCity.name} → {schedule.arrivalCity.name}
                    </h2>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
                    <span className="inline-flex items-center gap-1">
                      <Bus className="h-3.5 w-3.5 text-green-700" />
                      {schedule.bus.name}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <CalendarDays className="h-3.5 w-3.5 text-green-700" />
                      {fmtDateTime(schedule.departureTime)} WITA
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-green-700" />
                      Kedatangan {fmtDateTime(schedule.arrivalTime)} WITA
                    </span>
                  </div>
                  <p className="mt-2 text-[11px] text-gray-400">
                    Ditugaskan oleh{" "}
                    {schedule.assignedBy?.fullName || schedule.assignedBy?.name || "Operator"}
                  </p>
                  {schedule.verificationWindow && (() => {
                    const now = Date.now()
                    const arrival = new Date(schedule.arrivalTime).getTime()
                    const opens = new Date(schedule.verificationWindow.opensAt).getTime()
                    const state = now >= arrival ? "closed" : now < opens ? "not_open" : "open"
                    const meta =
                      state === "closed"
                        ? { label: "Verifikasi ditutup", className: "bg-gray-100 text-gray-600 border-gray-200" }
                        : state === "not_open"
                          ? { label: "Verifikasi belum dibuka", className: "bg-amber-50 text-amber-700 border-amber-200" }
                          : { label: "Verifikasi dibuka", className: "bg-green-50 text-green-700 border-green-200" }
                    return (
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
                        <span className={`rounded-full border px-2.5 py-1 font-semibold ${meta.className}`}>
                          {meta.label}
                        </span>
                        <span className="text-gray-500">
                          {fmtDateTime(schedule.verificationWindow.opensAt)} — {fmtDateTime(schedule.verificationWindow.closesAt)} WITA
                        </span>
                      </div>
                    )
                  })()}
                </div>
                <div className="w-full text-left sm:w-auto sm:text-right">
                  <p className="text-xs text-gray-500">
                    {schedule.stats.bookingCount} booking · {schedule.stats.passengerCount} penumpang
                  </p>
                  <p className="text-[11px] text-gray-400">
                    {schedule.stats.verified} diverifikasi · {schedule.stats.expired} kedaluwarsa
                  </p>
                  <span className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-green-700">
                    Kelola Jadwal <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </div>

              {schedule.bookings.length > 0 && (
                <div className="mt-4 border-t border-gray-100 pt-3">
                  <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                    Booking & Penumpang
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {schedule.bookings.slice(0, 4).map((booking) => (
                      <span
                        key={booking.id}
                        className="rounded-lg border border-gray-200 bg-gray-50 px-2.5 py-1 text-[11px] text-gray-600"
                      >
                        <b className="font-mono text-gray-800">{booking.bookingCode}</b>
                        {" · "}
                        {booking.passengers.map((passenger) => passenger.name).join(", ")}
                      </span>
                    ))}
                    {schedule.bookings.length > 4 && (
                      <span className="text-[11px] text-gray-400">
                        +{schedule.bookings.length - 4} booking lainnya
                      </span>
                    )}
                  </div>
                </div>
              )}
            </Link>
          ))}
        </div>
      )}
    </section>
  )
}
