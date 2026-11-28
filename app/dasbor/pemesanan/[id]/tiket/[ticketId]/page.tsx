"use client"

import Link from "next/link"
import { useParams } from "next/navigation"
import {
  ArrowLeft,
  CalendarDays,
  Download,
  FileText,
  History,
  MapPin,
  Ticket as TicketIcon,
} from "lucide-react"
import { useFetch } from "@/hooks/useFetch"
import { Loading } from "@/components"
import InfoField from "@/components/custom/InfoField"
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
  getTicketPaymentStatusMeta,
  getTicketStatusMeta,
} from "@/lib/ticket-status"
import { formatWitaDateTime } from "@/utils/converter"

export default function TicketDetailPage() {
  const { id, ticketId } = useParams<{ id: string; ticketId: string }>()
  const { data, loading } = useFetch<{ data: any }>(`/api/bookings/${id}`)
  const booking = data?.data
  const ticket = booking?.tickets?.find((item: any) => item.id === ticketId)

  if (loading) return <Loading label="Memuat detail tiket..." />
  if (!booking || !ticket) {
    return <p className="p-6 text-sm text-gray-500">Tiket tidak ditemukan.</p>
  }

  const ticketStatus = getTicketStatusMeta(ticket.status)
  const paymentStatus = getTicketPaymentStatusMeta(ticket.paymentStatus)
  const canPreviewPdf =
    booking.status === "PAID" &&
    ticket.paymentStatus === "PAID"
  const pdfUrl = `/api/bookings/${booking.id}/pdf?ticketId=${ticket.id}`
  const pdfUnavailableMessage =
    booking.status === "CANCELLED"
      ? "Tiket tidak tersedia karena pemesanan dibatalkan atau kedaluwarsa."
      : booking.status === "REFUNDED"
        ? "Tiket tidak tersedia karena pemesanan sedang atau sudah direfund."
        : "Tiket PDF tersedia setelah pembayaran lunas."
  const historyItems = (ticket.histories || []).map((history: any) => ({
    id: history.id,
    actionLabel: getHistoryActionLabel(history.action),
    createdAtLabel: `${formatWitaDateTime(history.createdAt)} WITA`,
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

  return (
    <section className="space-y-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <Button asChild variant="outline" size="sm" className="mb-3">
            <Link href={`/dasbor/pemesanan/${booking.id}`}>
              <ArrowLeft className="h-3.5 w-3.5" />
              Kembali
            </Link>
          </Button>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
            Detail Tiket
          </p>
          <h1 className="mt-1 font-mono text-2xl font-semibold text-gray-900">
            {ticket.ticketCode}
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            {ticket.passenger?.name || ticket.passengerName || "-"} · Kursi {ticket.seatName || "-"}
          </p>
        </div>
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">Status Tiket</p>
          <Badge variant="outline" className={`mt-1 ${ticketStatus.className}`}>
            {ticketStatus.label}
          </Badge>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-5">
          <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-gray-900">
              <TicketIcon className="h-4 w-4 text-green-700" />
              Informasi Tiket
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <InfoField label="Kode Tiket" value={ticket.ticketCode} />
              <InfoField
                label="Nama Penumpang"
                value={ticket.passenger?.name || ticket.passengerName || "-"}
              />
              <InfoField label="Nomor Kursi" value={ticket.seatName || "-"} />
              <InfoField
                label="Harga Dasar"
                value={`Rp ${Number(booking.schedule?.price || 0).toLocaleString("id-ID")}`}
              />
              <InfoField
                label="Harga Tiket"
                value={`Rp ${Number(ticket.price || 0).toLocaleString("id-ID")}`}
              />
              <InfoField
                label="Total Penumpang"
                value={`${booking.totalPeople || 0} orang`}
              />
              <InfoField
                label="Total Pembayaran Booking"
                value={`Rp ${Number(booking.totalPrice || 0).toLocaleString("id-ID")}`}
              />
              <InfoField label="Dibuat Pada" value={`${formatWitaDateTime(ticket.createdAt)} WITA`} />
              <InfoField label="Diperbarui Pada" value={`${formatWitaDateTime(ticket.updatedAt)} WITA`} />
            </div>
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-gray-900">
              <MapPin className="h-4 w-4 text-green-700" />
              Informasi Perjalanan
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <InfoField
                label="Rute"
                value={`${booking.schedule?.departureCity?.name || "-"} → ${booking.schedule?.arrivalCity?.name || "-"}`}
              />
              <InfoField label="Unit Bus" value={booking.schedule?.bus?.name || "-"} />
              <InfoField
                label="Waktu Keberangkatan"
                value={`${formatWitaDateTime(booking.schedule?.departureTime)} WITA`}
              />
              <InfoField
                label="Waktu Kedatangan"
                value={`${formatWitaDateTime(booking.schedule?.arrivalTime)} WITA`}
              />
              <InfoField label="Kode Pemesanan" value={booking.bookingCode} />
            </div>
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-gray-900">
              <History className="h-4 w-4 text-green-700" />
              Riwayat Tiket
            </h2>
            <HistoryTimeline items={historyItems} emptyLabel="Belum ada riwayat tiket." />
          </div>
        </div>

        <aside className="space-y-4 xl:sticky xl:top-24 xl:self-start">
          <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-gray-900">
              <CalendarDays className="h-4 w-4 text-green-700" />
              Status Operasional
            </h2>
            <div className="mt-4 space-y-3">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">Status Pembayaran</p>
                <Badge variant="outline" className={`mt-1 ${paymentStatus.className}`}>
                  {paymentStatus.label}
                </Badge>
              </div>
            </div>
          </div>
        </aside>
      </div>

      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 p-5">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-gray-900">
              <FileText className="h-4 w-4 text-green-700" />
              Preview Tiket
            </h2>
            <p className="mt-1 text-xs text-gray-500">
              Preview tiket penumpang ini. Tombol unduh tersedia di kanan.
            </p>
          </div>
          {canPreviewPdf && (
            <Button asChild>
              <a href={`${pdfUrl}&download=1`}>
                <Download className="h-4 w-4" />
                Unduh Tiket
              </a>
            </Button>
          )}
        </div>
        {canPreviewPdf ? (
          <iframe
            src={`${pdfUrl}#view=FitH`}
            title="Preview tiket PDF"
            className="h-[560px] w-full bg-gray-50 sm:h-[720px]"
          />
        ) : (
          <div className="p-6">
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
              {pdfUnavailableMessage}
            </p>
          </div>
        )}
      </div>
    </section>
  )
}
