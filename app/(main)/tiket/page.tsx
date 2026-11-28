'use client'

import api from '@/lib/axios'
import { useState, useEffect, useCallback, useRef } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { toIndDate, toIndTime } from '@/utils/converter'
import { CountdownTimer, Loading, TurnstileWidget } from '@/components'
import { getReasonLabel } from '@/data/booking-reasons'
import {
  getActorName,
  getActorTypeBadge,
  getActorTypeLabel,
  getHistoryActionLabel,
} from '@/lib/history-meta'
import { getTicketStatusMeta } from '@/lib/ticket-status'
import {
  getBookingStatusBadgeClass,
  getBookingStatusDotClass,
  getBookingStatusLabel,
} from '@/data/booking-status'
import { toast } from 'sonner'
import { 
  QrCode, 
  CheckCircle2, 
  Clock, 
  XCircle, 
  History, 
  Copy, 
  ChevronDown, 
  ChevronUp, 
  Ticket as TicketIcon,
  ShieldCheck,
  User,
  ArrowRight,
  Phone,
  RefreshCw,
  Download
} from 'lucide-react'

export default function TicketPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const code = searchParams.get('code') || null

  const [loading, setLoading] = useState(false)
  const [data, setData] = useState<any>(null)
  const [expandedHistory, setExpandedHistory] = useState<Record<string, boolean>>({})
  const [turnstileToken, setTurnstileToken] = useState("")
  const [turnstileReset, setTurnstileReset] = useState(0)
  const [accessToken, setAccessToken] = useState("")
  const [manualPayment, setManualPayment] = useState<any>(null)
  const accessTokenRef = useRef("")

  const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY
  const captchaReady = !turnstileSiteKey || turnstileToken !== "" || accessToken !== ""

  const fetchData = useCallback(async () => {
    if (!code) {
      router.replace('/')
      return
    }
    setLoading(true)
    try {
      const response = await api.post('/api/bookings/status', {
        bookingCode: `${code}`,
        turnstileToken: accessTokenRef.current ? undefined : turnstileToken,
        accessToken: accessTokenRef.current || undefined,
      })
      const booking = response.data.data

      if (!booking) {
        toast.error("Data pemesanan tidak ditemukan.")
        router.replace('/')
        return
      }

      setData(booking)
      setManualPayment(response.data.payment || null)
      if (response.data.accessToken) {
        accessTokenRef.current = response.data.accessToken
        setAccessToken(response.data.accessToken)
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Gagal mengambil data tiket")
      if (err?.response?.status === 400) {
        accessTokenRef.current = ""
        setAccessToken("")
        setTurnstileToken("")
        setTurnstileReset((value) => value + 1)
      } else {
        router.replace('/')
      }
    } finally {
      setLoading(false)
    }
  }, [code, router, turnstileToken])

  useEffect(() => {
    if (!code) {
      router.replace('/')
      return
    }
    if (turnstileSiteKey && !turnstileToken && !accessTokenRef.current) return
    fetchData()
  }, [code, router, turnstileSiteKey, turnstileToken, fetchData])

  const handleCopy = (text: string, label: string) => {
    navigator.clipboard.writeText(text)
    toast.success(`${label} berhasil disalin!`)
  }

  const toggleHistory = (ticketId: string) => {
    setExpandedHistory(prev => ({
      ...prev,
      [ticketId]: !prev[ticketId]
    }))
  }


  if (!data && turnstileSiteKey && !captchaReady) {
    return (
      <section className="min-h-screen flex items-center justify-center px-4">
        <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-8 shadow-sm text-center space-y-4">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-green-100 text-green-700 flex items-center justify-center">
            <ShieldCheck size={24} />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-gray-900">Verifikasi Akses Tiket</h1>
            <p className="text-xs text-gray-500 mt-1">
              Selesaikan captcha untuk menampilkan detail tiket Anda.
            </p>
          </div>
          <div className="flex justify-center">
            <TurnstileWidget
              resetKey={`ticket-${turnstileReset}`}
              onVerify={setTurnstileToken}
              onExpire={() => setTurnstileToken("")}
            />
          </div>
          {turnstileToken && (
            <button
              type="button"
              onClick={() => fetchData()}
              className="w-full rounded-xl bg-green-700 py-2.5 text-sm font-semibold text-white hover:bg-green-800 transition"
            >
              Tampilkan Tiket
            </button>
          )}
        </div>
      </section>
    )
  }

  if (loading) {
    return (
      <section className="min-h-screen flex items-center justify-center">
        <Loading />
      </section>
    )
  }

  if (!data) return null

  const schedule = data.schedule || {}
  const bus = schedule.bus || {}
  const departureCity = schedule.departureCity || {}
  const arrivalCity = schedule.arrivalCity || {}
  const tickets: any[] = data.tickets || []

  return (
    <section className="max-w-5xl mx-auto px-4 py-12 min-h-screen">
      {/* Kartu Utama Ringkasan Perjalanan */}
      <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden mb-8">
        {/* Header Booking */}
        <div className="flex flex-wrap items-center justify-between border-b border-gray-200 px-6 py-4 bg-gray-50/50 gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-green-100 text-green-700 rounded-xl">
              <TicketIcon size={22} />
            </div>
            <div>
              <h2 className="font-semibold text-lg text-gray-900">E-Ticket & Boarding Pass</h2>
              <p className="text-xs text-gray-500">Rincian reservasi dan tiket resmi BoeingBus</p>
            </div>
          </div>
          <div className="flex flex-col text-right">
            <span className="text-[10px] uppercase font-semibold text-gray-400 tracking-wider">Booking Code</span>
            <div className="flex items-center gap-2">
              <span className="font-mono font-bold text-base text-gray-900">{data.bookingCode}</span>
              <button
                onClick={() => handleCopy(data.bookingCode, "Kode Booking")}
                className="p-1 hover:bg-gray-200 text-gray-500 rounded transition"
                title="Salin Kode Booking"
              >
                <Copy size={14} />
              </button>
            </div>
          </div>
        </div>

        {/* Schedule Strip */}
        <div className="grid grid-cols-1 md:grid-cols-3 border-b border-gray-200 divide-y md:divide-y-0 md:divide-x divide-gray-200">
          <div className="p-6 text-start">
            <span className="text-xs font-semibold uppercase text-gray-400">Keberangkatan</span>
            <h3 className="text-lg font-bold text-gray-800 mt-1">{departureCity.name || '-'}</h3>
            <p className="text-xs text-gray-600 mt-1">
              {schedule.departureTime ? toIndDate(schedule.departureTime) : '-'} <br />
              <span className="font-semibold text-gray-900">{schedule.departureTime ? toIndTime(schedule.departureTime) : '-'} WITA</span>
            </p>
          </div>

          <div className="p-6 text-center flex flex-col justify-center items-center bg-gray-50/30">
            <span className="text-xs text-gray-400 font-medium">{bus.name || 'Armada BoeingBus'}</span>
            <div className="flex items-center gap-2 my-2 text-green-600 font-semibold text-sm">
              <span>{departureCity.name || '-'}</span>
              <ArrowRight size={16} />
              <span>{arrivalCity.name || '-'}</span>
            </div>
            <span className={`px-3 py-1 rounded-full text-xs font-semibold border ${getBookingStatusBadgeClass(data.status)}`}>
              Status Booking: {getBookingStatusLabel(data.status)}
            </span>
          </div>

          <div className="p-6 text-start md:text-end">
            <span className="text-xs font-semibold uppercase text-gray-400">Kedatangan</span>
            <h3 className="text-lg font-bold text-gray-800 mt-1">{arrivalCity.name || '-'}</h3>
            <p className="text-xs text-gray-600 mt-1">
              {schedule.arrivalTime ? toIndDate(schedule.arrivalTime) : '-'} <br />
              <span className="font-semibold text-gray-900">{schedule.arrivalTime ? toIndTime(schedule.arrivalTime) : '-'} WITA</span>
            </p>
          </div>
        </div>

        {/* Informasi Pemesan & Pembayaran */}
        <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-gray-200 text-xs bg-gray-50/20">
          <div className="p-6 space-y-2">
            <h4 className="font-semibold text-gray-700 uppercase tracking-wider text-[11px] mb-3">Informasi Pemesan</h4>
            <div className="flex justify-between py-1 border-b border-gray-100">
              <span className="text-gray-500">Nama Kontak</span>
              <span className="font-semibold text-gray-800">{data.name || '-'}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-gray-100">
              <span className="text-gray-500">No. Telepon / WhatsApp</span>
              <span className="font-semibold text-gray-800">{data.phoneNumber || '-'}</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-gray-500">Jumlah Penumpang</span>
              <span className="font-semibold text-gray-800">{data.totalPeople} Kursi</span>
            </div>
          </div>

          <div className="p-6 space-y-2">
            <h4 className="font-semibold text-gray-700 uppercase tracking-wider text-[11px] mb-3">Rincian Pembayaran</h4>
            <div className="flex justify-between py-1 border-b border-gray-100">
              <span className="text-gray-500">Metode Pembayaran</span>
              <span className="font-semibold text-gray-800">
                {data.paymentMethod === 'QRIS_STATIC'
                  ? 'QRIS Statis (Manual)'
                  : data.paymentMethod || 'QRIS'}
              </span>
            </div>
            <div className="flex justify-between py-1 border-b border-gray-100">
              <span className="text-gray-500">Waktu Bayar</span>
              <span className="font-semibold text-gray-800">
                {data.paidAt ? `${toIndDate(data.paidAt)} ${toIndTime(data.paidAt)} WITA` : '-'}
              </span>
            </div>
            <div className="flex justify-between py-1 text-sm font-bold text-gray-900">
              <span>Total Tarif</span>
              <span className="text-green-700">Rp {data.totalPrice?.toLocaleString('id-ID')}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Panel WAITING / CONFIRMED */}
      {['WAITING', 'CONFIRMED'].includes(data.status) && manualPayment?.mode === 'manual' && (
        <div className="mb-8 overflow-hidden rounded-2xl border border-amber-200 bg-white shadow-sm">
          <div className="border-b border-amber-100 bg-amber-50/70 px-6 py-4">
            <h3 className="font-semibold text-amber-900 flex items-center gap-2">
              <Clock size={18} />
              Menunggu Konfirmasi Operator
            </h3>
            <p className="text-xs text-amber-700 mt-1">
              Jangan melakukan pembayaran sebelum operator mengonfirmasi ketersediaan kursi.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 p-6 text-xs">
            <div className="space-y-3">
              <div className="rounded-xl bg-gray-50 border border-gray-100 px-3 py-2.5">
                <p className="text-gray-500">Kode Booking</p>
                <p className="font-mono font-bold text-gray-900 mt-0.5">{data.bookingCode}</p>
              </div>
              <div className="rounded-xl bg-gray-50 border border-gray-100 px-3 py-2.5">
                <p className="text-gray-500">Total Tagihan</p>
                <p className="font-bold text-gray-900 mt-0.5">
                  Rp {Number(manualPayment.amount || 0).toLocaleString('id-ID')}
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <div className="rounded-xl bg-gray-50 border border-gray-100 px-3 py-2.5">
                <p className="text-gray-500">Batas Konfirmasi</p>
                <p className="font-semibold text-amber-700 mt-0.5">
                  {manualPayment.expiresAt
                    ? `${toIndDate(manualPayment.expiresAt)} ${toIndTime(manualPayment.expiresAt)} WITA`
                    : '-'}
                </p>
              </div>
              <CountdownTimer
                targetDate={manualPayment.expiresAt}
                label="Sisa Waktu Konfirmasi"
                variant="amber"
              />
              <div className="rounded-xl border border-gray-200 p-3 space-y-1 text-gray-600">
                <p className="font-semibold text-gray-800">Yang akan terjadi:</p>
                <p>1. Operator menghubungi Anda melalui WhatsApp.</p>
                <p>2. Operator mengonfirmasi kursi dan mengubah status.</p>
                <p>3. QRIS statis muncul setelah status Menunggu Pembayaran.</p>
                <p>4. Tiket terbit setelah pembayaran divalidasi.</p>
              </div>
            </div>

            <div className="space-y-3">
              <div className="rounded-xl border border-green-200 bg-green-50 p-3">
                <p className="text-[10px] uppercase tracking-wider text-green-700 font-semibold">Operator</p>
                <p className="font-semibold text-green-900 mt-0.5">
                  {manualPayment.operator?.name || 'BoeingBus'}
                </p>
                <p className="text-green-700">
                  {manualPayment.operator?.phoneNumber || 'Nomor belum tersedia'}
                </p>
              </div>

              {manualPayment.operator?.whatsappUrl && (
                <a
                  href={manualPayment.operator.whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-green-700 py-2.5 font-semibold text-white hover:bg-green-800 transition"
                >
                  <Phone size={14} />
                  Hubungi Operator
                </a>
              )}

              <button
                type="button"
                onClick={() => fetchData()}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-gray-200 py-2.5 font-medium text-gray-700 hover:bg-gray-50 transition"
              >
                <RefreshCw size={14} />
                Cek Status Konfirmasi
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Panel PENDING: QRIS Statis */}
      {data.status === 'PENDING' && manualPayment?.mode === 'manual' && (
        <div className="mb-8 overflow-hidden rounded-2xl border border-green-200 bg-white shadow-sm">
          <div className="border-b border-green-100 bg-green-50/70 px-6 py-4">
            <h3 className="font-semibold text-green-900 flex items-center gap-2">
              <QrCode size={18} />
              Pembayaran QRIS Statis
            </h3>
            <p className="text-xs text-green-700 mt-1">
              Operator sudah mengonfirmasi. Bayar melalui QRIS statis, lalu kirim bukti ke operator.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 p-6">
            <div className="flex flex-col items-center justify-center text-center">
              <div className="rounded-2xl border-2 border-dashed border-gray-200 bg-white p-2 shadow-xs">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={manualPayment.qrisImageUrl}
                  alt="QRIS Statis Operator"
                  className="h-44 w-44 object-contain"
                />
              </div>
              <span className="mt-2 text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                QRIS Statis
              </span>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between rounded-xl bg-gray-50 border border-gray-100 px-3 py-2.5">
                <span className="text-gray-500">Total Tagihan</span>
                <span className="font-bold text-gray-900">
                  Rp {Number(manualPayment.amount || 0).toLocaleString('id-ID')}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-gray-50 border border-gray-100 px-3 py-2.5">
                <span className="text-gray-500">Batas Pembayaran</span>
                <span className="font-semibold text-amber-700">
                  {manualPayment.expiresAt
                    ? `${toIndDate(manualPayment.expiresAt)} ${toIndTime(manualPayment.expiresAt)} WITA`
                    : '-'}
                </span>
              </div>
              {(manualPayment.reasonCode || manualPayment.reasonNote) && (
                <div className="rounded-xl border border-orange-200 bg-orange-50 p-3 text-orange-800">
                  <p className="font-semibold">Status:</p>
                  <p>
                    {getReasonLabel(manualPayment.reasonCode) || 'Menunggu pembayaran'}
                    {manualPayment.reasonNote ? ` — ${manualPayment.reasonNote}` : ''}
                  </p>
                </div>
              )}
              <CountdownTimer
                targetDate={manualPayment.expiresAt}
                label="Sisa Waktu Pembayaran"
                variant="amber"
              />
              <div className="rounded-xl border border-gray-200 p-3 space-y-1 text-gray-600">
                <p className="font-semibold text-gray-800">Langkah pembayaran:</p>
                <p>1. Scan QRIS dan bayar sesuai nominal.</p>
                <p>2. Kirim bukti pembayaran ke operator.</p>
                <p>3. Operator memvalidasi status menjadi PAID.</p>
                <p>4. Tiket otomatis terbit setelah validasi.</p>
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <div className="rounded-xl border border-green-200 bg-green-50 p-3">
                <p className="text-[10px] uppercase tracking-wider text-green-700 font-semibold">Operator</p>
                <p className="font-semibold text-green-900 mt-0.5">
                  {manualPayment.operator?.name || 'BoeingBus'}
                </p>
                <p className="text-green-700">
                  {manualPayment.operator?.phoneNumber || 'Nomor belum tersedia'}
                </p>
              </div>

              {manualPayment.operator?.whatsappUrl && (
                <a
                  href={manualPayment.operator.whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-green-700 py-2.5 font-semibold text-white hover:bg-green-800 transition"
                >
                  <Phone size={14} />
                  Konfirmasi via WhatsApp
                </a>
              )}

              <button
                type="button"
                onClick={() => fetchData()}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-gray-200 py-2.5 font-medium text-gray-700 hover:bg-gray-50 transition"
              >
                <RefreshCw size={14} />
                Cek Status Validasi
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Panel REFUND */}
      {data.booking?.status === 'REFUNDED' && (
        <div className="mb-8 rounded-2xl border border-teal-200 bg-teal-50 p-6 shadow-sm">
          <h3 className="font-semibold text-gray-900 flex items-center gap-2">
            <RefreshCw size={18} />
            {getBookingStatusLabel(data.booking.status)}
          </h3>
          <p className="text-xs text-gray-600 mt-1">
            Dana sudah dikembalikan. Tiket pada pemesanan ini tidak berlaku.
          </p>
          {(data.booking.refundReasonCode || data.booking.refundReasonNote || data.booking.refundReason) && (
            <p className="text-xs text-gray-600 mt-2">
              Alasan: {getReasonLabel(data.booking.refundReasonCode) || data.booking.refundReason}
              {data.booking.refundReasonNote ? ` — ${data.booking.refundReasonNote}` : ''}
            </p>
          )}
          <button
            type="button"
            onClick={() => fetchData()}
            className="mt-3 inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 transition"
          >
            <RefreshCw size={13} />
            Cek Status Refund
          </button>
        </div>
      )}

      {/* Bagian Manajemen Tiket & Boarding Pass Individu */}
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
              <TicketIcon className="text-green-600" size={24} />
              Daftar Tiket Penumpang ({tickets.length} Tiket)
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Tunjukkan kode tiket berikut kepada Kernet saat verifikasi.
            </p>
          </div>
        </div>

        {tickets.length === 0 ? (
          <div className="p-8 text-center bg-gray-50 border border-dashed border-gray-300 rounded-2xl">
            <Clock className="mx-auto text-gray-400 mb-2" size={32} />
            <h4 className="font-semibold text-gray-700">Tiket Belum Diterbitkan</h4>
            <p className="text-xs text-gray-500 max-w-md mx-auto mt-1">
              Tiket akan otomatis digenerate setelah status pembayaran diverifikasi (PAID).
            </p>
          </div>
        ) : (
          <article className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
            <div className="p-5 sm:p-7">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-gray-200 pb-5">
                <div>
                  <p className="text-xl font-bold tracking-tight">
                    <span className="bg-gradient-to-tr from-green-600 to-green-900 bg-clip-text text-transparent">
                      BoeingBus
                    </span>
                  </p>
                  <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-gray-400">
                    E-Ticket - Dokumen Perjalanan Bus
                  </p>
                </div>
                <div className="text-left sm:text-right">
                  <p className="text-[9px] font-bold uppercase tracking-wider text-gray-400">Booking Reference</p>
                  <p className="mt-0.5 font-mono text-sm font-bold text-gray-900">{data.bookingCode}</p>
                  <p className="mt-1 text-[10px] text-gray-500">
                    Dibuat {tickets[0]?.createdAt
                      ? `${toIndDate(tickets[0].createdAt)} ${toIndTime(tickets[0].createdAt)} WITA`
                      : "-"}
                  </p>
                </div>
              </div>

              <div className="mt-5">
                <h3 className="text-[10px] font-bold uppercase tracking-[0.16em] text-green-900">Ringkasan Perjalanan</h3>
                <div className="mt-2 overflow-hidden rounded-xl border border-gray-200">
                  <table className="w-full text-left text-xs">
                    <tbody className="divide-y divide-gray-100">
                      {[
                        ["Rute", `${departureCity.name} → ${arrivalCity.name}`],
                        ["Keberangkatan", `${toIndDate(data.schedule.departureTime)}, ${toIndTime(data.schedule.departureTime)} WITA`],
                        ["Kedatangan", `${toIndDate(data.schedule.arrivalTime)}, ${toIndTime(data.schedule.arrivalTime)} WITA`],
                        ["Pemesan", data.name],
                        ["Armada", bus.name],
                        ["Jumlah Penumpang", `${data.totalPeople} orang`],
                      ].map(([label, value]) => (
                        <tr key={label}>
                          <th className="w-44 px-3 py-2 text-[9px] font-bold uppercase tracking-wider text-gray-400">{label}</th>
                          <td className="px-3 py-2 font-medium text-gray-800">{value}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="mt-5">
                <h3 className="text-[10px] font-bold uppercase tracking-[0.16em] text-green-900">Daftar Penumpang</h3>
                <div className="mt-2 overflow-x-auto rounded-xl border border-gray-200">
                  <table className="w-full min-w-[860px] text-left text-xs">
                    <thead>
                      <tr className="bg-green-100 text-green-950">
                        {["No.", "Nama Penumpang", "Kursi", "Kode Tiket", "Status", "Bayar", "Kode Booking"].map((header) => (
                          <th key={header} className="border-b border-green-200 px-3 py-2 text-[9px] font-bold uppercase tracking-wider">
                            {header}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {tickets.map((ticket: any, index: number) => (
                        <tr key={ticket.id} className="bg-white">
                          <td className="px-3 py-2 text-gray-500">{index + 1}</td>
                          <td className="px-3 py-2 font-semibold text-gray-900">{ticket.passenger?.name || ticket.passengerName || data.name}</td>
                          <td className="px-3 py-2 font-semibold text-green-900">{ticket.seatName || `#${ticket.passengerIndex}`}</td>
                          <td className="px-3 py-2 font-mono text-[10px] text-gray-700">{ticket.ticketCode}</td>
                          <td className="px-3 py-2">
                            <span className={`rounded-full border px-2 py-0.5 text-[9px] font-semibold ${getTicketStatusMeta(ticket.status).className}`}>
                              {getTicketStatusMeta(ticket.status).label}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-gray-700">{ticket.paymentStatus}</td>
                          <td className="px-3 py-2 font-mono text-[10px] text-gray-500">{data.bookingCode}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="mt-5 grid gap-4 border-t border-gray-200 pt-4 text-xs sm:grid-cols-2">
                <div>
                  <p className="font-semibold text-gray-900">Aturan Perjalanan</p>
                  <ul className="mt-2 space-y-1.5 text-gray-500">
                    <li>Tiket hanya berlaku untuk rute, jadwal, armada, dan kursi yang tertera.</li>
                    <li>Tunjukkan tiket kepada Kernet saat verifikasi.</li>
                    <li>Datang lebih awal dan simpan tiket selama perjalanan.</li>
                  </ul>
                </div>
                <div>
                  <p className="font-semibold text-gray-900">Panduan Penggunaan</p>
                  <ol className="mt-2 space-y-1.5 text-gray-500">
                    <li>1. Simpan halaman tiket ini atau unduh PDF.</li>
                    <li>2. Datang sesuai jadwal keberangkatan.</li>
                    <li>3. Tunjukkan kode tiket kepada Kernet.</li>
                  </ol>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 pt-4">
                <p className="text-[10px] text-gray-500">
                  Dibuat {tickets[0]?.createdAt
                    ? `${toIndDate(tickets[0].createdAt)} ${toIndTime(tickets[0].createdAt)} WITA`
                    : "-"}
                </p>
                {data.booking?.status === "PAID" && (
                  <button
                    type="button"
                    disabled={!accessToken}
                    onClick={() =>
                      window.open(
                        `/api/bookings/${data.id}/pdf?token=${encodeURIComponent(accessToken)}&download=1`,
                        "_blank",
                        "noopener,noreferrer"
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-green-200 bg-white px-3 py-1.5 text-[10px] font-semibold text-green-800 transition hover:bg-green-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Download size={13} />
                    Unduh PDF
                  </button>
                )}
              </div>
            </div>
          </article>
        )}
      </div>

      {/* Riwayat Status Pemesanan (Booking History) */}
      {data.histories && data.histories.length > 0 && (
        <div className="mt-8 bg-white border border-gray-200 rounded-2xl p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-gray-100 pb-3">
            <h3 className="text-base font-bold text-gray-900 flex items-center gap-2">
              <History size={18} className="text-purple-600" />
              Riwayat Perubahan Status Pemesanan
            </h3>
            <span className="text-xs text-gray-400">Audit Trail Booking #{data.bookingCode}</span>
          </div>

          <div className="relative border-l-2 border-gray-200 ml-3 space-y-4 py-2">
            {data.histories.map((bh: any) => (
              <div key={bh.id} className="relative pl-6">
                <div className={`absolute -left-1.5 top-1 w-3 h-3 rounded-full border-2 border-white ${getBookingStatusDotClass(bh.status)}`} />

                <div className="flex flex-wrap items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-gray-900">{getHistoryActionLabel(bh.action)}</span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${getTicketStatusMeta(bh.status).className}`}>
                      Status: {getTicketStatusMeta(bh.status).label}
                    </span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${getActorTypeBadge(bh.actorType)}`}>
                      {getActorTypeLabel(bh.actorType)}
                    </span>
                  </div>
                  <span className="text-gray-400 text-[11px]">
                    {toIndDate(bh.createdAt)} pukul {toIndTime(bh.createdAt)} WITA
                  </span>
                </div>

                <div className="text-xs text-gray-600 mt-1">
                  <span className="text-gray-400">Aktor:</span> <span className="font-medium text-gray-800">{getActorName(bh.actor, bh.actorType)}</span>
                  {bh.reasonCode && (
                    <p className="text-gray-600 mt-0.5">
                      Alasan: <span className="font-medium">{getReasonLabel(bh.reasonCode)}</span>
                    </p>
                  )}
                  {bh.notes && (
                    <p className="text-gray-600 mt-0.5 italic bg-gray-50 p-2 rounded-lg border border-gray-100">
                      "{bh.notes}"
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}