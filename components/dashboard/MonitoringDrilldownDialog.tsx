"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { ArrowUpRight, FileText, Ticket, Wallet } from "lucide-react"
import api from "@/lib/axios"
import { Dialog, TablePagination } from "@/components"
import {
  formatRupiah,
  type MonitoringDrilldownContext,
  type MonitoringDrilldownTicket,
} from "@/lib/monitoring"

type DrilldownResponse = {
  meta: {
    startDate: string | null
    endDate: string | null
    allPeriod: boolean
    page: number
    limit: number
    total: number
  }
  summary: {
    revenue: number
    tickets: number
  }
  tickets: MonitoringDrilldownTicket[]
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Makassar",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value))
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Makassar",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(`${value}T12:00:00+08:00`))
}

export default function MonitoringDrilldownDialog({
  context,
  onClose,
}: {
  context: MonitoringDrilldownContext | null
  onClose: () => void
}) {
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [data, setData] = useState<DrilldownResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!context) return
    setPage(1)
    setLimit(10)
    setData(null)
  }, [context])

  useEffect(() => {
    if (!context) return
    let active = true
    setLoading(true)
    setError(null)

    api
      .get<DrilldownResponse>("/api/monitoring/drilldown", {
        params: {
          startDate: context.startDate,
          endDate: context.endDate,
          allPeriod: context.allPeriod ? 1 : undefined,
          route: context.route || undefined,
          busId: context.busId || undefined,
          page,
          limit,
        },
      })
      .then((response) => {
        if (active) setData(response.data)
      })
      .catch((err) => {
        if (active) {
          setError(err?.response?.data?.message || "Gagal memuat detail data.")
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [context, page, limit])

  const totalPages = data ? Math.max(1, Math.ceil(data.meta.total / limit)) : 1
  const subtitle = context
    ? context.allPeriod
      ? "Semua Periode"
      : context.startDate && context.endDate
        ? `${formatDate(context.startDate)} – ${formatDate(context.endDate)}`
        : ""
    : ""

  return (
    <Dialog
      open={Boolean(context)}
      onClose={onClose}
      title={context?.title || "Detail Tiket PAID"}
      subtitle={`${subtitle}${context?.route ? ` · ${context.route}` : ""} · Berdasarkan tanggal pembayaran`}
      maxWidth="5xl"
      bodyClassName="px-5 pb-5 pt-4"
    >
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-3">
          <div className="flex items-center gap-2 text-[11px] font-medium text-gray-500">
            <Wallet className="h-3.5 w-3.5 text-green-700" />
            Pendapatan
          </div>
          <p className="mt-1 text-base font-semibold text-gray-900">
            {formatRupiah(data?.summary.revenue || 0)}
          </p>
        </div>
        <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-3">
          <div className="flex items-center gap-2 text-[11px] font-medium text-gray-500">
            <Ticket className="h-3.5 w-3.5 text-green-700" />
            Tiket Terjual
          </div>
          <p className="mt-1 text-base font-semibold text-gray-900">
            {data?.summary.tickets || 0} tiket
          </p>
        </div>
      </div>

      {error && (
        <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </p>
      )}

      <div className="mt-4 overflow-x-auto rounded-xl border border-gray-200">
        <table className="w-full min-w-[1120px] text-left text-xs">
          <thead className="bg-gray-50 text-[10px] uppercase tracking-wider text-gray-500">
            <tr>
              <th className="w-12 px-3 py-2.5 text-center">No</th>
              <th className="px-3 py-2.5">Kode Pesanan</th>
              <th className="px-3 py-2.5">Penumpang</th>
              <th className="px-3 py-2.5">Kursi</th>
              <th className="px-3 py-2.5">Tiket</th>
              <th className="px-3 py-2.5">Rute & Unit</th>
              <th className="px-3 py-2.5">Waktu Keberangkatan</th>
              <th className="px-3 py-2.5">Waktu Kedatangan</th>
              <th className="px-3 py-2.5 text-right">Total Pembayaran</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {(data?.tickets || []).map((ticket, index) => (
              <tr key={ticket.id} className="align-top transition hover:bg-green-50/40">
                <td className="px-3 py-3 text-center font-mono text-gray-400">
                  {(page - 1) * limit + index + 1}
                </td>
                <td className="px-3 py-3">
                  <Link
                    href={`/dasbor/pemesanan/${ticket.bookingId}`}
                    className="font-medium text-green-700 hover:text-green-900 hover:underline"
                  >
                    {ticket.bookingCode}
                  </Link>
                </td>
                <td className="px-3 py-3">
                  <p className="font-medium text-gray-800">{ticket.passengerName || "-"}</p>
                  <p className="text-[11px] text-gray-400">{ticket.bookingPhone}</p>
                </td>
                <td className="px-3 py-3">
                  <p className="text-gray-800 font-semibold">{ticket.seatName || "-"}</p>
                </td>
                <td className="px-3 py-3">
                  <Link
                    href={`/dasbor/pemesanan/${ticket.bookingId}/tiket/${ticket.id}`}
                    className="font-semibold text-green-700 hover:text-green-900 hover:underline"
                  >
                    {ticket.ticketCode}
                  </Link>
                </td>
                <td className="px-3 py-3">
                  <p className="text-gray-800">{ticket.route}</p>
                  <p className="mt-0.5 text-[11px] text-gray-500">{ticket.unit}</p>
                </td>
                <td className="px-3 py-3 text-gray-600">{formatDateTime(ticket.departureTime)}</td>
                <td className="px-3 py-3 text-gray-600">{formatDateTime(ticket.arrivalTime)}</td>
                <td className="px-3 py-3 text-right font-semibold text-gray-900">
                  {formatRupiah(ticket.price)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!loading && (data?.tickets || []).length === 0 && (
          <p className="px-4 py-10 text-center text-xs text-gray-400">
            Tidak ada tiket PAID pada periode ini.
          </p>
        )}
        {loading && <p className="px-4 py-10 text-center text-xs text-gray-400">Memuat tiket...</p>}
      </div>

      <TablePagination
        currentPage={page}
        totalPages={totalPages}
        limit={limit}
        onPageChange={setPage}
        onLimitChange={(value) => { setLimit(value); setPage(1) }}
      />
    </Dialog>
  )
}
