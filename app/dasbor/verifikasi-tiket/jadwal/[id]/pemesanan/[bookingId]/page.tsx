"use client"

import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { useEffect, useMemo, useState } from "react"
import { useSession } from "next-auth/react"
import {
  ArrowLeft,
  Bus,
  CalendarDays,
  CheckCircle2,
  History,
  MapPin,
  Ticket,
  Users,
  Eye,
} from "lucide-react"
import { toast } from "sonner"
import api from "@/lib/axios"
import { useFetch } from "@/hooks/useFetch"
import { Dialog, Loading } from "@/components"
import HistoryTimeline from "@/components/dashboard/HistoryTimeline"
import SeatMapReadOnly from "@/components/booking/SeatMapReadOnly"
import { Badge } from "@/components/shadcn/badge"
import { Button } from "@/components/shadcn/button"
import { Checkbox } from "@/components/shadcn/checkbox"
import { getBookingStatusBadgeClass, getBookingStatusLabel } from "@/data/booking-status"
import {
  getActorName,
  getActorTypeBadge,
  getActorTypeLabel,
  getHistoryActionLabel,
} from "@/lib/history-meta"
import {
  getTicketPaymentStatusMeta,
  getTicketStatusMeta,
} from "@/lib/ticket-status"

function fmtDateTime(value: string) {
  return new Date(value).toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Makassar",
  })
}

const eligibilityClass = (tone: string) => {
  if (tone === "green") return "border-green-200 bg-green-50 text-green-700"
  if (tone === "orange") return "border-orange-200 bg-orange-50 text-orange-700"
  if (tone === "amber") return "border-amber-200 bg-amber-50 text-amber-700"
  return "border-gray-200 bg-gray-100 text-gray-600"
}

const badgeClass = (value: string) => {
  if (["PAID", "USED"].includes(value)) {
    return "bg-green-50 text-green-700 border-green-200"
  }
  if (["REFUNDED", "CANCELLED"].includes(value)) {
    return "bg-red-50 text-red-700 border-red-200"
  }
  return "bg-amber-50 text-amber-700 border-amber-200"
}

export default function StaffBookingDetailPage() {
  const { id: scheduleId, bookingId } = useParams<{
    id: string
    bookingId: string
  }>()
  const { data: session, status } = useSession()
  const router = useRouter()
  const { data, loading, refetch } = useFetch<any>(
    `/api/staff/bookings/${bookingId}`
  )
  const booking = data?.data
  const [selected, setSelected] = useState<string[]>([])
  const [saving, setSaving] = useState(false)
  const [detailTicket, setDetailTicket] = useState<any | null>(null)

  useEffect(() => {
    if (status === "loading") return
    if (!session || session.user.role !== "STAFF") {
      router.replace("/dasbor")
    }
  }, [session, status, router])

  const tickets = booking?.tickets || []
  const scheduleSeats = booking?.schedule?.seats || []
  const paidSeatIds = Array.from(
    new Set(
      tickets
        .filter((ticket: any) => ticket.paymentStatus === "PAID")
        .map(
          (ticket: any) =>
            ticket.scheduleSeatId ||
            scheduleSeats.find((seat: any) => seat.name === ticket.seatName)?.id
        )
        .filter(Boolean)
    )
  ) as string[]
  const verificationState = !booking?.verificationWindow
    ? "closed"
    : Date.now() >= new Date(booking.schedule?.arrivalTime).getTime()
      ? "closed"
      : Date.now() < new Date(booking.verificationWindow.opensAt).getTime()
        ? "not_open"
        : "open"
  const verificationOpen = verificationState === "open"
  const verifiable = useMemo(
    () =>
      booking?.status === "PAID" && verificationOpen
        ? tickets.filter((ticket: any) => ticket.eligibility?.canVerify)
        : [],
    [tickets, booking?.status, verificationOpen]
  )

  useEffect(() => {
    setSelected(verifiable.map((ticket: any) => ticket.id))
  }, [verifiable.length, bookingId])

  if (status === "loading" || loading) return <Loading />
  if (!booking) {
    return (
      <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center text-sm text-gray-500">
        Booking tidak ditemukan atau Anda tidak ditugaskan.
      </div>
    )
  }

  const bookingHistoryItems = (booking.histories || []).map((history: any) => ({
    id: history.id,
    actionLabel: getHistoryActionLabel(history.action),
    createdAtLabel: `${fmtDateTime(history.createdAt)} WITA`,
    actorName: getActorName(history.actor, history.actorType),
    actorTypeLabel: getActorTypeLabel(history.actorType),
    actorTypeClassName: getActorTypeBadge(history.actorType),
    actorRole: history.actor?.role?.code,
    notes: history.notes,
    badges: [{
      label: getBookingStatusLabel(history.status),
      className: getBookingStatusBadgeClass(history.status),
    }],
  }))

  const ticketHistoryItems = tickets.flatMap((ticket: any) =>
    (ticket.histories || []).map((history: any) => ({
      id: history.id,
      actionLabel: `${ticket.seatName || ticket.ticketCode} · ${getHistoryActionLabel(history.action)}`,
      createdAtLabel: `${fmtDateTime(history.createdAt)} WITA`,
      actorName: getActorName(history.actor, history.actorType),
      actorTypeLabel: getActorTypeLabel(history.actorType),
      actorTypeClassName: getActorTypeBadge(history.actorType),
      actorRole: history.actor?.role?.code,
      notes: history.notes,
      badges: [{
        label: getTicketStatusMeta(history.status).label,
        className: getTicketStatusMeta(history.status).className,
      }],
    }))
  )

  async function verify(markAll = false) {
    setSaving(true)
    try {
      const response = await api.post(`/api/staff/bookings/${bookingId}/verify`, {
        markAll,
        ticketIds: markAll ? undefined : selected,
      })
      toast.success(response.data?.message || "Verifikasi berhasil.")
      setSelected([])
      refetch()
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Gagal verifikasi.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <Button variant="outline" size="icon" asChild>
            <Link
              href={`/dasbor/verifikasi-tiket/jadwal/${scheduleId}`}
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-gray-400">
              Detail Booking
            </p>
            <h1 className="font-mono text-xl font-semibold text-gray-900">
              {booking.bookingCode}
            </h1>
            <p className="mt-1 text-xs text-gray-500">
              {booking.passengers?.[0]?.name || booking.name} ·{" "}
              {booking.passengers?.[0]?.phoneNumber || "-"}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={booking.status === "PAID" ? "default" : "outline"}>
            {booking.status}
          </Badge>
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
          {booking.verificationWindow
            ? `Dibuka ${fmtDateTime(booking.verificationWindow.opensAt)} · Ditutup ${fmtDateTime(booking.verificationWindow.closesAt)} WITA`
            : "-"}
          . Detail penumpang tetap dapat dilihat.
        </p>
      </div>

      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="bg-gray-50 text-[9px] uppercase tracking-wider text-gray-400">
              <th className="px-4 py-2.5">Total Penumpang</th>
              <th className="px-4 py-2.5">Harga Tiket</th>
              <th className="px-4 py-2.5">Total Pembayaran</th>
            </tr>
          </thead>
          <tbody>
            <tr className="font-semibold text-gray-800">
              <td className="px-4 py-3">{booking.totalPeople} orang</td>
              <td className="px-4 py-3">Rp {Number(booking.schedule?.price || 0).toLocaleString("id-ID")}</td>
              <td className="px-4 py-3">Rp {Number(booking.totalPrice || 0).toLocaleString("id-ID")}</td> 
            </tr>
          </tbody>
        </table>
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-gray-900">Preview Kursi Booking</h2>
            <p className="mt-0.5 text-xs text-gray-500">
              Menampilkan seluruh kursi penumpang dengan pembayaran PAID pada booking ini.
            </p>
          </div>
          <span className="rounded-full border border-green-200 bg-green-50 px-2.5 py-1 text-[10px] font-semibold text-green-700">
            {paidSeatIds.length} kursi PAID
          </span>
        </div>
        <div className="mt-4">
          <SeatMapReadOnly seats={scheduleSeats} highlightSeatIds={paidSeatIds} compact />
        </div>
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-5 py-4">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-gray-900">
              <Users className="h-4 w-4 text-green-700" />
              Penumpang & Tiket
            </h2>
            <p className="text-xs text-gray-500">
              Pilih penumpang yang hadir, lalu lakukan verifikasi.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => verify(false)}
              disabled={selected.length === 0 || !verificationOpen}
              loading={saving}
            >
              Verifikasi Dipilih ({selected.length})
            </Button>
            <Button
              size="sm"
              onClick={() => verify(true)}
              disabled={verifiable.length === 0 || !verificationOpen}
              loading={saving}
            >
              Verifikasi Semua
            </Button>
          </div>
        </div>

        <div className="divide-y divide-gray-100">
          {tickets.map((ticket: any) => {
            const canVerify = verificationOpen && Boolean(ticket.eligibility?.canVerify)
            return (
              <div key={ticket.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <label className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={selected.includes(ticket.id)}
                    disabled={!canVerify}
                    onChange={(event) =>
                      setSelected((current) =>
                        event.target.checked
                          ? [...current, ticket.id]
                          : current.filter((id) => id !== ticket.id)
                      )
                    }
                    className="h-4 w-4 rounded border-gray-300 text-green-700"
                  />
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-gray-100 font-mono text-xs font-bold">
                    {ticket.seatName || `#${ticket.passengerIndex}`}
                  </span>
                  <span>
                    <span className="block text-sm font-semibold text-gray-900">
                      {ticket.passenger?.name || ticket.passengerName}
                    </span>
                    <span className="font-mono text-[11px] text-gray-500">
                      {ticket.ticketCode}
                    </span>
                  </span>
                </label>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badgeClass(ticket.paymentStatus)}`}>
                    Pembayaran: {ticket.paymentStatus}
                  </span>
                  <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badgeClass(ticket.status)}`}>
                    Tiket: {getTicketStatusMeta(ticket.status).label}
                  </span>
                  {ticket.eligibility && (
                    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${eligibilityClass(ticket.eligibility.tone)}`}>
                      {ticket.eligibility.message}
                    </span>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setDetailTicket(ticket)}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Detail
                  </Button>
                </div>
              </div>
            )
          })}
          {tickets.length === 0 && (
            <div className="p-8 text-center text-sm text-gray-400">
              Belum ada tiket pada booking ini.
            </div>
          )}
        </div>
      </div>

      <Dialog
        open={Boolean(detailTicket)}
        onClose={() => setDetailTicket(null)}
        title="Detail Tiket"
        subtitle={detailTicket ? `${detailTicket.ticketCode} · ${detailTicket.passenger?.name || detailTicket.passengerName || "-"}` : ""}
        maxWidth="lg"
      >
        {detailTicket && (
          <div className="space-y-4 text-xs">
            <div className="overflow-hidden rounded-xl border border-gray-200">
              <div className="border-b border-gray-100 bg-gray-50 px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                Informasi Perjalanan
              </div>
              <table className="w-full text-left">
                <tbody className="divide-y divide-gray-100">
                  {[
                    ["Rute", `${booking.schedule?.departureCity?.name || "-"} → ${booking.schedule?.arrivalCity?.name || "-"}`],
                    ["Armada", booking.schedule?.bus?.name || "-"],
                    ["Kode Booking", booking.bookingCode],
                    ["Total Penumpang", `${booking.totalPeople || 0} orang`],
                    ["Keberangkatan", `${fmtDateTime(booking.schedule?.departureTime)} WITA`],
                    ["Waktu Kedatangan", `${fmtDateTime(booking.schedule?.arrivalTime)} WITA`],
                    ["Harga Tiket", `Rp ${Number(booking.schedule?.price || 0).toLocaleString("id-ID")}`],
                  ].map(([label, value]) => (
                    <tr key={label}>
                      <th className="w-52 py-2 pl-3 pr-3 text-[10px] uppercase tracking-wider text-gray-400">{label}</th>
                      <td className="py-2 pr-3 font-medium text-gray-800">{value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badgeClass(detailTicket.status)}`}>
                Tiket: {getTicketStatusMeta(detailTicket.status).label}
              </span>
              <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badgeClass(detailTicket.paymentStatus)}`}>
                Pembayaran: {detailTicket.paymentStatus}
              </span>
              <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${eligibilityClass(detailTicket.eligibility?.tone || "gray")}`}>
                {detailTicket.eligibility?.message || "Status verifikasi tidak tersedia."}
              </span>
            </div>

            <div className="overflow-hidden rounded-xl border border-gray-200">
              <div className="border-b border-gray-100 bg-gray-50 px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                Informasi Tiket
              </div>
              <table className="w-full text-left">
                <tbody className="divide-y divide-gray-100">
                  {[
                    ["Kode Tiket", detailTicket.ticketCode],
                    ["Penumpang", detailTicket.passenger?.name || detailTicket.passengerName || "-"],
                    ["Kursi", detailTicket.seatName || "-"],
                    ["Total Pembayaran", `Rp ${Number(booking.totalPrice || 0).toLocaleString("id-ID")}`],
                  ].map(([label, value]) => (
                    <tr key={label}>
                      <th className="w-52 py-2 pl-3 pr-3 text-[10px] uppercase tracking-wider text-gray-400">{label}</th>
                      <td className="py-2 pr-3 font-medium text-gray-800">{value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {detailTicket.paymentStatus === "PAID" &&
              (() => {
                const ticketSeatId =
                  detailTicket.scheduleSeatId ||
                  scheduleSeats.find((seat: any) => seat.name === detailTicket.seatName)?.id
                if (!ticketSeatId) return null
                return (
                  <div className="rounded-xl border border-gray-200 p-3">
                    <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-gray-400">Preview Kursi Tiket</p>
                    <SeatMapReadOnly
                      seats={scheduleSeats}
                      highlightSeatIds={[ticketSeatId]}
                      compact
                    />
                  </div>
                )
              })()}

            <div className="border-t border-gray-100 pt-3">
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-gray-400">Riwayat Tiket</p>
              <HistoryTimeline
                items={(detailTicket.histories || []).map((history: any) => ({
                  id: history.id,
                  actionLabel: getHistoryActionLabel(history.action),
                  createdAtLabel: `${fmtDateTime(history.createdAt)} WITA`,
                  actorName: getActorName(history.actor, history.actorType),
                  actorTypeLabel: getActorTypeLabel(history.actorType),
                  actorTypeClassName: getActorTypeBadge(history.actorType),
                  actorRole: history.actor?.role?.code,
                  notes: history.notes,
                  badges: [{
                    label: getTicketStatusMeta(history.status).label,
                    className: getTicketStatusMeta(history.status).className,
                  }],
                }))}
                emptyLabel="Belum ada riwayat tiket."
              />
            </div>
          </div>
        )}
      </Dialog>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-gray-200 bg-white p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-gray-900">
            <History className="h-4 w-4 text-green-700" />
            Riwayat Booking
          </h2>
          <div className="max-h-72 overflow-y-auto">
            <HistoryTimeline items={bookingHistoryItems} emptyLabel="Belum ada riwayat booking." />
          </div>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-gray-900">
            <Ticket className="h-4 w-4 text-green-700" />
            Riwayat Tiket
          </h2>
          <div className="max-h-72 overflow-y-auto">
            <HistoryTimeline items={ticketHistoryItems} emptyLabel="Belum ada riwayat tiket." />
          </div>
        </div>
      </div>
    </section>
  )
}
