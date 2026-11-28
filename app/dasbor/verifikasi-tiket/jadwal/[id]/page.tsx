"use client"

import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { useEffect } from "react"
import { useSession } from "next-auth/react"
import {
  ArrowLeft,
  ArrowRight,
  Bus,
  CalendarDays,
  CheckCircle2,
  Clock,
  History,
  MapPin,
  Ticket,
  Users,
} from "lucide-react"
import { toast } from "sonner"
import api from "@/lib/axios"
import { useFetch } from "@/hooks/useFetch"
import { Loading } from "@/components"
import HistoryTimeline from "@/components/dashboard/HistoryTimeline"
import { Badge } from "@/components/shadcn/badge"
import { Button } from "@/components/shadcn/button"
import {
  getActorName,
  getActorTypeBadge,
  getActorTypeLabel,
  getHistoryActionLabel,
} from "@/lib/history-meta"
import {
  getScheduleStatusMeta,
} from "@/lib/schedule-status"

function fmtDateTime(value: string) {
  return new Date(value).toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Makassar",
  })
}

export default function StaffScheduleDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { data: session, status } = useSession()
  const router = useRouter()
  const { data, loading, refetch } = useFetch<any>(`/api/staff/schedules/${id}`)
  const schedule = data?.data
  useEffect(() => {
    if (status === "loading") return
    if (!session || session.user.role !== "STAFF") {
      router.replace("/dasbor")
    }
  }, [session, status, router])

  if (status === "loading" || loading) return <Loading />
  if (!schedule) {
    return (
      <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center text-sm text-gray-500">
        Jadwal tidak ditemukan atau Anda tidak ditugaskan.
      </div>
    )
  }

  const bookings = schedule.bookings || []
  const allTickets = bookings.flatMap((booking: any) => booking.tickets || [])
  const verified = allTickets.filter((ticket: any) => ticket.status === "USED").length
  const expired = allTickets.filter((ticket: any) => ticket.status === "EXPIRED").length
  const historyItems = (schedule.histories || []).map((history: any) => ({
    id: history.id,
    actionLabel: getHistoryActionLabel(history.action),
    createdAtLabel: `${fmtDateTime(history.createdAt)} WITA`,
    actorName: getActorName(history.actor, history.actorType),
    actorTypeLabel: getActorTypeLabel(history.actorType),
    actorTypeClassName: getActorTypeBadge(history.actorType),
    actorRole: history.actor?.role?.code,
    notes: history.notes,
    badges: [],
    details: [],
  }))

  const verificationState = !schedule.verificationWindow
    ? "closed"
    : Date.now() >= new Date(schedule.arrivalTime).getTime()
      ? "closed"
      : Date.now() < new Date(schedule.verificationWindow.opensAt).getTime()
        ? "not_open"
        : "open"

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <Button variant="outline" size="icon" asChild>
            <Link href="/dasbor/verifikasi-tiket">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-gray-400">
              Detail Jadwal
            </p>
            <h1 className="text-xl font-semibold text-gray-900">
              {schedule.departureCity.name} → {schedule.arrivalCity.name}
            </h1>
            <p className="mt-1 text-xs text-gray-500">
              {schedule.bus.name} · {fmtDateTime(schedule.departureTime)} WITA
            </p>
          </div>
        </div>
      </div>

      <div className={`rounded-2xl border p-5 ${
        verificationState === "open"
          ? "border-green-200 bg-green-50"
          : verificationState === "not_open"
            ? "border-amber-200 bg-amber-50"
            : "border-gray-200 bg-gray-50"
      }`}>
        <p className={`text-sm font-semibold ${
          verificationState === "open"
            ? "text-green-800"
            : verificationState === "not_open"
              ? "text-amber-800"
              : "text-gray-700"
        }`}>
          {verificationState === "open"
            ? "Verifikasi Dibuka"
            : verificationState === "not_open"
              ? "Verifikasi Belum Dibuka"
              : "Verifikasi Ditutup"}
        </p>
        <p className="mt-1 text-xs text-gray-600">
          {schedule.verificationWindow
            ? `Dibuka ${fmtDateTime(schedule.verificationWindow.opensAt)} · Ditutup ${fmtDateTime(schedule.verificationWindow.closesAt)} WITA`
            : "-"}
          . Detail booking dan tiket tetap dapat dilihat.
        </p>
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white">
        <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-gray-900">Daftar Booking</h2>
            <p className="text-xs text-gray-500">{bookings.length} booking aktif</p>
          </div>
          <Link
            href={`/dasbor/verifikasi-tiket`}
            className="text-xs font-semibold text-green-700 hover:text-green-800"
          >
            Kembali ke daftar
          </Link>
        </div>
        <div className="divide-y divide-gray-100">
          {bookings.map((booking: any) => {
            const tickets = booking.tickets || []
            const bookingVerified = tickets.filter((ticket: any) => ticket.status === "USED").length
            return (
              <div key={booking.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <div>
                  <p className="font-mono text-sm font-bold text-gray-900">{booking.bookingCode}</p>
                  <p className="text-xs text-gray-500">
                    {booking.passengers?.[0]?.name || booking.name} · {booking.totalPeople} penumpang
                  </p>
                  <p className="mt-1 text-[11px] text-gray-400">
                    {booking.passengers?.map((passenger: any) => passenger.name).join(", ")}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <Badge variant={booking.status === "PAID" ? "default" : "outline"}>
                    {booking.status}
                  </Badge>
                  <span className="text-[11px] text-gray-500">
                    {bookingVerified}/{tickets.length} diverifikasi
                  </span>
                  <Button variant="outline" size="sm" asChild>
                    <Link
                      href={`/dasbor/verifikasi-tiket/jadwal/${id}/pemesanan/${booking.id}`}
                    >
                      Kelola Penumpang
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                </div>
              </div>
            )
          })}
          {bookings.length === 0 && (
            <div className="p-8 text-center text-sm text-gray-400">
              Belum ada booking aktif pada jadwal ini.
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-gray-200 bg-white p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-gray-900">
            <Users className="h-4 w-4 text-green-700" />
            Kernet Ditugaskan
          </h2>
          <div className="mt-3 space-y-2">
            {(schedule.staff || []).map((item: any) => (
              <div key={item.staff.id} className="rounded-xl border border-gray-100 bg-gray-50 px-3 py-2 text-xs">
                <p className="font-semibold text-gray-800">{item.staff.fullName || item.staff.name}</p>
                <p className="text-gray-400">
                  Ditugaskan oleh {item.assignedBy?.fullName || item.assignedBy?.name || "Operator"}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-gray-900">
            <History className="h-4 w-4 text-green-700" />
            Riwayat Jadwal
          </h2>
          <div className="max-h-72 overflow-y-auto">
            <HistoryTimeline items={historyItems} emptyLabel="Belum ada riwayat jadwal." />
          </div>
        </div>
      </div>
    </section>
  )
}
