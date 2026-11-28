'use client'

import Link from 'next/link'
import { useState, useMemo, useEffect, useCallback, useRef } from 'react'
import api from "@/lib/axios";
import { useFetch } from "@/hooks/useFetch"
import { toast } from "sonner"
import { useParams } from "next/navigation";
import { Loading, Dialog, TurnstileWidget, Navbar, Footer, CountdownTimer } from "@/components"
import SeatPicker, { type ScheduleSeatView } from "@/components/booking/SeatPicker"
import ScheduleDiscountBadge from "@/components/booking/ScheduleDiscountBadge"
import {
  INDONESIAN_PHONE_ERROR,
  formatIndonesianPhoneDisplay,
  formatIndonesianPhoneInput,
  normalizeIndonesianPhone,
} from "@/lib/phone"
import { isPastBookingCutoff } from "@/lib/wita-date"
import { Button } from "@/components/shadcn/button"
import { Checkbox } from "@/components/shadcn/checkbox"
import { Input } from "@/components/shadcn/input"
import { Label } from "@/components/shadcn/label"
import { 
  User, 
  LoaderCircle, 
  Users, 
  Info, 
  Ticket, 
  ChevronRight,
  QrCode,
  Copy,
  CheckCircle2,
  ExternalLink,
  AlertTriangle,
  ArrowLeft,
  Minus,
  Plus,
  RefreshCw,
  Download,
  FileText
} from 'lucide-react'

// Types
type Facility = { facility: { id: string; name: string } }
type Bus = {
  name: string
  facilities: Facility[]
}
type City = { name: string }
type Schedule = {
  id: string
  departureTime: string
  arrivalTime: string
  price: number
  basePrice: number
  discountPercent: number
  seat_available: number
  isActive: boolean
  departureCity: City
  arrivalCity: City
  bus: Bus
}

type ApiResponse<T> = { data: T; total: number }

type QrisInfo = {
  qrString: string
  qrCodeUrl: string
  expiryTime: string
  grossAmount: number
  transactionId: string
  actionUrl?: string;
}

type PaymentInfo = {
  expiresAt?: string | null
}

type PaymentStatus =
  | "WAITING"
  | "CONFIRMED"
  | "PENDING"
  | "PAID"
  | "CANCELLED"
  | "REFUNDED"

export default function BookingPage() {
  const { id } = useParams();
  const { data: scheduleRes, loading } = useFetch<ApiResponse<Schedule>>(`/api/schedules/${id}`)

  const data = scheduleRes?.data;
  const {
    data: seatRes,
    refetch: refetchSeats,
    loading: seatsLoading,
    error: seatsError,
  } = useFetch<{
    data: { seats: ScheduleSeatView[] };
  }>(`/api/schedules/${id}/seats`)

  const seats = seatRes?.data?.seats ?? []
  const [selectedSeatIds, setSelectedSeatIds] = useState<string[]>([])
  const [seatLockToken, setSeatLockToken] = useState("")
  const [seatLockExpiresAt, setSeatLockExpiresAt] = useState<string | null>(null)
  const [lockingSeats, setLockingSeats] = useState(false)
  const [passengers, setPassengers] = useState<
    { name: string; phoneNumber: string }[]
  >([]);
  const [termsAccepted, setTermsAccepted] = useState(false);

  const passengerName = passengers[0]?.name || "";
  const passengerPhoneNumber = passengers[0]?.phoneNumber || "";
  const totalPassenger = selectedSeatIds.length;

  const setPassengerName = (value: string) =>
    setPassengers((current) =>
      current.map((passenger, index) =>
        index === 0 ? { ...passenger, name: value } : passenger
      )
    );

  const setPassengerPhoneNumber = (value: string) =>
    setPassengers((current) =>
      current.map((passenger, index) =>
        index === 0 ? { ...passenger, phoneNumber: value } : passenger
      )
    );

  useEffect(() => {
    setPassengers((current) =>
      selectedSeatIds.map(
        (_, index) => current[index] || { name: "", phoneNumber: "" }
      )
    )
  }, [selectedSeatIds])

  const toggleSeat = async (seatId: string) => {
    if (isBookingClosed || seatDataUnavailable) return;

    if (seatLockToken) {
      try {
        await api.delete(`/api/schedules/${id}/seats/lock`, {
          data: { token: seatLockToken, seatIds: selectedSeatIds },
        })
      } catch {
        // Lock lama akan kedaluwarsa otomatis.
      }
      setSeatLockToken("")
      setSeatLockExpiresAt(null)
      refetchSeats()
    }

    setSelectedSeatIds((current) =>
      current.includes(seatId)
        ? current.filter((id) => id !== seatId)
        : [...current, seatId]
    )
  }

  const updatePassenger = (
    index: number,
    field: "name" | "phoneNumber",
    value: string
  ) =>
    setPassengers((current) =>
      current.map((passenger, passengerIndex) =>
        passengerIndex === index ? { ...passenger, [field]: value } : passenger
      )
    );

  const formatPhoneOnBlur = (index: number) => {
    const normalized = normalizeIndonesianPhone(passengers[index]?.phoneNumber);
    if (normalized) {
      updatePassenger(index, "phoneNumber", formatIndonesianPhoneDisplay(normalized));
    }
  };
  
  const [confirmationDialog, setConfirmationDialog] = useState(false);
  const [paymentDialog, setPaymentDialog] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isCheckingPayment, setIsCheckingPayment] = useState(false);
  const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const paymentMode = "midtrans" as const;
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileReset, setTurnstileReset] = useState(0);

  // Data transaksi pembayaran
  const [qrisData, setQrisData] = useState<QrisInfo | null>(null);
  const [paymentInfo, setPaymentInfo] = useState<PaymentInfo | null>(null);
  const [createdBooking, setCreatedBooking] = useState<any>(null);
  const [accessToken, setAccessToken] = useState<string>("");
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>("WAITING");
  const [bookingClosed, setBookingClosed] = useState(false);
  const [refreshAfterPayment, setRefreshAfterPayment] = useState(false);
  const refreshScheduledRef = useRef(false);

  const expiresAt = paymentInfo?.expiresAt || qrisData?.expiryTime;
  const captchaReady = !turnstileSiteKey || turnstileToken !== "";

  const resetTurnstile = () => {
    setTurnstileToken("");
    setTurnstileReset((value) => value + 1);
  };

  // Perhitungan total harga otomatis & validasi ketersediaan
  const totalPayment = useMemo(() => {
    return totalPassenger * (data?.price ?? 0);
  }, [totalPassenger, data?.price]);

  const isSeatExhausted = !data || data.seat_available <= 0;
  const isSeatEnough = data ? totalPassenger <= data.seat_available : false;
  const isBookingClosed = data ? isPastBookingCutoff(data.departureTime) : false;
  const seatDataUnavailable = Boolean(seatsError) || (!seatsLoading && seats.length === 0);
  const normalizedPrimaryPhone = normalizeIndonesianPhone(passengerPhoneNumber);
  const phoneError =
    passengerPhoneNumber.trim() && !normalizedPrimaryPhone
      ? INDONESIAN_PHONE_ERROR
      : "";
  const invalidPassenger = passengers.findIndex(
    (passenger) =>
      passenger.name.trim().length < 3 ||
      (passenger.phoneNumber.trim() &&
        !normalizeIndonesianPhone(passenger.phoneNumber))
  );
  const isValid =
    invalidPassenger === -1 &&
    Boolean(normalizedPrimaryPhone) &&
    totalPassenger > 0 &&
    isSeatEnough &&
    !isSeatExhausted &&
    !isBookingClosed &&
    !seatDataUnavailable &&
    termsAccepted;

  // Countdown Timer Pembayaran
  useEffect(() => {
    if (!paymentDialog || paymentStatus === "PAID" || !expiresAt) return;

    const interval = setInterval(() => {
      if (new Date(expiresAt).getTime() <= Date.now()) {
        setBookingClosed(true);
        void api
          .post("/api/bookings/status", {
            bookingCode: createdBooking?.bookingCode,
            accessToken,
          })
          .catch(() => undefined);
        clearInterval(interval);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [paymentDialog, expiresAt, paymentStatus, createdBooking?.bookingCode, accessToken]);

  // Polling Status Pembayaran Setiap 3.5 Detik
  const checkStatus = useCallback(async (manual = false) => {
    if (!createdBooking?.bookingCode) return;

    try {
      if (manual) setIsCheckingPayment(true);

      const res = await api.post("/api/bookings/status", {
        bookingCode: createdBooking.bookingCode,
        accessToken,
      });

      const currentStatus = res.data?.data?.status as PaymentStatus | undefined;
      const nextPayment = res.data?.payment;

      if (currentStatus) {
        setPaymentStatus(currentStatus);
        if (nextPayment) setPaymentInfo(nextPayment);
        if (res.data?.accessToken) setAccessToken(res.data.accessToken);

        if (currentStatus === "PAID") {
          toast.success("Pembayaran berhasil dikonfirmasi dan tiket telah terbit!");
          setRefreshAfterPayment(true);
        } else if (currentStatus === "CANCELLED") {
          toast.error(res.data?.data?.cancelReason || "Pesanan telah dibatalkan.");
        } else if (
          currentStatus === "REFUNDED"
        ) {
          toast.info(`Pesanan sedang dalam proses refund (${currentStatus}).`);
        }
      }
    } catch (err: any) {
      if (err?.response?.status === 404) {
        setBookingClosed(true);
        toast.error(
          err?.response?.data?.message ||
            "Pemesanan telah dihapus karena melewati batas waktu."
        );
      } else if (manual) {
        toast.error(err?.response?.data?.message || "Gagal memeriksa status pembayaran.");
      }
    } finally {
      if (manual) setIsCheckingPayment(false);
    }
  }, [createdBooking?.bookingCode, isCheckingPayment, accessToken]);

  useEffect(() => {
    if (
      !paymentDialog ||
      bookingClosed ||
      !createdBooking?.bookingCode ||
      !accessToken ||
      ["PAID", "CANCELLED", "REFUNDED"].includes(paymentStatus)
    ) {
      return;
    }

    const source = new EventSource(
      `/api/bookings/payment-events?code=${encodeURIComponent(
        createdBooking.bookingCode
      )}&token=${encodeURIComponent(accessToken)}`
    )

    const onPayment = (event: MessageEvent) => {
      try {
        const payload = JSON.parse(event.data) as {
          status?: string
          reason?: string | null
        }
        const nextStatus = payload.status

        if (nextStatus === "DELETED") {
          setBookingClosed(true)
          toast.error(payload.reason || "Pemesanan telah dihapus.")
          source.close()
          return
        }

        if (
          nextStatus === "WAITING" ||
          nextStatus === "CONFIRMED" ||
          nextStatus === "PENDING" ||
          nextStatus === "PAID" ||
          nextStatus === "CANCELLED" ||
          nextStatus === "REFUNDED"
        ) {
          setPaymentStatus(nextStatus)
        }

        if (nextStatus === "PAID") {
          toast.success("Pembayaran berhasil dikonfirmasi dan tiket telah terbit!")
          setRefreshAfterPayment(true)
          source.close()
        } else if (nextStatus === "CANCELLED") {
          toast.error(payload.reason || "Pesanan telah dibatalkan.")
          source.close()
        } else if (nextStatus === "REFUNDED") {
          toast.info("Pesanan telah direfund.")
          source.close()
        }
      } catch {
        // Abaikan payload SSE yang tidak valid.
      }
    }

    source.addEventListener("payment", onPayment as EventListener)
    return () => source.close()
  }, [
    paymentDialog,
    bookingClosed,
    createdBooking?.bookingCode,
    accessToken,
    paymentStatus,
  ]);

  const handleSubmit = async () => {
    if (isBookingClosed) {
      toast.error(
        "Pemesanan ditutup pada hari keberangkatan. Silakan pilih jadwal mulai besok."
      );
      return;
    }

    if (seatDataUnavailable) {
      toast.error("Data kursi belum tersedia. Muat ulang kursi terlebih dahulu.");
      return;
    }

    if (selectedSeatIds.length === 0) {
      toast.error("Pilih kursi terlebih dahulu.");
      return;
    }

    // Validasi kursi sebelum kirim
    if (data && data.seat_available < totalPassenger) {
      toast.error(`Sisa kursi tidak mencukupi. Hanya tersisa ${data.seat_available} kursi.`);
      return;
    }

    if (!captchaReady) {
      toast.error("Selesaikan verifikasi captcha terlebih dahulu.");
      return;
    }

    if (invalidPassenger !== -1) {
      const invalid = passengers[invalidPassenger];
      toast.error(
        invalid.phoneNumber.trim() && !normalizeIndonesianPhone(invalid.phoneNumber)
          ? `Periksa nomor WhatsApp penumpang ${invalidPassenger + 1}. ${INDONESIAN_PHONE_ERROR}`
          : `Lengkapi nama penumpang ${invalidPassenger + 1} minimal 3 karakter.`
      );
      return;
    }

    if (!normalizedPrimaryPhone) {
      toast.error(`Nomor WhatsApp kontak utama wajib diisi. ${INDONESIAN_PHONE_ERROR}`);
      return;
    }

    let lockToken = seatLockToken

    try {
      setIsLoading(true)

      if (!lockToken) {
        setLockingSeats(true)
        try {
          const lockResponse = await api.post(`/api/schedules/${id}/seats/lock`, {
            seatIds: selectedSeatIds,
          })
          lockToken = lockResponse.data?.data?.token || ""
          setSeatLockToken(lockToken)
          setSeatLockExpiresAt(lockResponse.data?.data?.expiresAt || null)
          refetchSeats()
        } catch (lockError: any) {
          refetchSeats()
          toast.error(
            lockError?.response?.data?.message ||
              "Kursi yang dipilih baru saja diambil pengguna lain."
          )
          window.setTimeout(() => window.location.reload(), 900)
          return
        } finally {
          setLockingSeats(false)
        }
      }

      const payload = {
        scheduleId: id,
        passengers: passengers.map((passenger) => ({
          name: passenger.name.trim(),
          phoneNumber: normalizeIndonesianPhone(passenger.phoneNumber),
        })),
        name: passengerName.trim(),
        phoneNumber: normalizedPrimaryPhone,
        totalPeople: totalPassenger,
        seatIds: selectedSeatIds,
        seatLockToken: lockToken,
        paymentMode,
        turnstileToken,
      }

      const response = await api.post("/api/bookings", payload);
      const { data: booking, qris, payment, accessToken: token } = response.data;

      setCreatedBooking(booking);
      setQrisData(qris);
      setPaymentInfo(payment);
      setAccessToken(token || "");
      setPaymentStatus((booking.status as PaymentStatus) || "WAITING");
      setBookingClosed(false);

      toast.success("Kode QRIS berhasil diterbitkan!");
      setConfirmationDialog(false);
      setPaymentDialog(true);
      resetTurnstile();
    } catch (e: any) {
      resetTurnstile();

      if (lockToken) {
        try {
          await api.delete(`/api/schedules/${id}/seats/lock`, {
            data: { token: lockToken, seatIds: selectedSeatIds },
          })
        } catch {
          // Server juga melepas lock pada jalur kegagalan booking.
        }
        setSeatLockToken("")
        setSeatLockExpiresAt(null)
        refetchSeats()
      }

      toast.error(e?.response?.data?.message || "Gagal memproses pemesanan tiket.");
      if (e?.response?.status === 409) {
        window.setTimeout(() => window.location.reload(), 900);
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!refreshAfterPayment || paymentDialog || confirmationDialog) return
    if (refreshScheduledRef.current) return
    refreshScheduledRef.current = true
    const timer = window.setTimeout(() => window.location.reload(), 150)
    return () => window.clearTimeout(timer)
  }, [refreshAfterPayment, paymentDialog, confirmationDialog])

  const closePaymentDialog = () => {
    setPaymentDialog(false)
  }

  async function downloadQrCode() {
    const url = qrisData?.qrCodeUrl
    if (!url) return
    const filename = `qris-${createdBooking?.bookingCode || "pembayaran"}.png`

    const triggerDownload = (href: string, revoke = false) => {
      const anchor = document.createElement("a")
      anchor.href = href
      anchor.download = filename
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      if (revoke) URL.revokeObjectURL(href)
    }

    if (url.startsWith("data:")) {
      triggerDownload(url)
      return
    }

    try {
      const response = await fetch(url)
      if (!response.ok) throw new Error("Gagal mengunduh QR.")
      const blob = await response.blob()
      triggerDownload(URL.createObjectURL(blob), true)
    } catch {
      window.open(url, "_blank", "noopener,noreferrer")
    }
  }

  const handleCopyBookingCode = () => {
    if (!createdBooking?.bookingCode) return;
    navigator.clipboard.writeText(createdBooking.bookingCode);
    toast.success("Kode booking berhasil disalin!");
  };

  const ticketPdfUrl =
    createdBooking?.id && accessToken
      ? `/api/bookings/${createdBooking.id}/pdf?token=${encodeURIComponent(accessToken)}`
      : "";

  if (loading) return <Loading fullScreen label="Memuat jadwal..." />;

  if (!data) {
    return (
      <div className="min-h-screen bg-gray-50/60">
        <Navbar />
        <main className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-4 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
            <AlertTriangle className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-xl font-semibold text-gray-900">
            Jadwal tidak tersedia
          </h1>
          <p className="mt-2 text-sm text-gray-500">
            Jadwal ini tidak ditemukan. Silakan pilih jadwal lain.
          </p>
          <Link
            href="/jadwal"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-green-700 px-5 py-3 text-sm font-semibold text-white hover:bg-green-800"
          >
            <ArrowLeft className="h-4 w-4" />
            Kembali ke Jadwal
          </Link>
        </main>
        <Footer />
      </div>
    );
  }

  if (data.isActive === false || isBookingClosed) {
    return (
      <div className="min-h-screen bg-gray-50/60">
        <Navbar />
        <main className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-4 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
            <AlertTriangle className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-xl font-semibold text-gray-900">
            {isBookingClosed
              ? "Pemesanan sudah ditutup"
              : "Jadwal tidak tersedia"}
          </h1>
          <p className="mt-2 text-sm text-gray-500">
            {isBookingClosed
              ? "Pemesanan ditutup pada hari keberangkatan. Silakan pilih jadwal lain mulai besok."
              : "Jadwal ini sudah tidak aktif. Silakan pilih jadwal lain."}
          </p>
          <Link
            href="/jadwal"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-green-700 px-5 py-3 text-sm font-semibold text-white hover:bg-green-800"
          >
            <ArrowLeft className="h-4 w-4" />
            Kembali ke Jadwal
          </Link>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50/60">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-6 md:px-6 md:py-10">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/jadwal"
            className="inline-flex items-center gap-2 text-xs font-semibold text-gray-600 hover:text-green-700"
          >
            <ArrowLeft className="h-4 w-4" />
            Kembali ke Jadwal
          </Link>
          <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold uppercase tracking-wider">
            {[
              { label: 'Jadwal', active: false },
              { label: 'Data Pemesan', active: true },
              { label: 'Pembayaran', active: false },
              { label: 'Selesai', active: false },
            ].map((step, index) => (
              <div key={step.label} className="flex items-center gap-2">
                <span
                  className={`rounded-full px-2.5 py-1 ${
                    step.active
                      ? 'bg-green-700 text-white'
                      : 'bg-white text-gray-400 ring-1 ring-gray-200'
                  }`}
                >
                  {index + 1}. {step.label}
                </span>
                {index < 3 && <ChevronRight className="h-3 w-3 text-gray-300" />}
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-5">
      
      {/* LEFT: FORM SECTION */}
      <section className="lg:col-span-3 space-y-6">
        <div className="bg-white border border-gray-200 rounded-xl p-6 md:p-8 shadow-xs">
          <div className="mb-8">
            <h2 className="text-2xl font-semibold">Data Pemesan</h2>
            <p className="text-sm text-gray-500 mt-1">
              Isi data penumpang sesuai identitas yang akan berangkat.
            </p>
            <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-800">
              Pemesanan ditutup pada hari keberangkatan. Pesan paling lambat
              H-1 pukul 23.59 WITA.
            </p>
          </div>

          {/* Sold Out Warning Banner */}
          {isSeatExhausted && (
            <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-red-800">Tiket Habis (Sold Out)</p>
                <p className="text-xs text-red-600 mt-0.5">
                  Seluruh kursi pada jadwal armada ini telah habis dipesan. Silakan kembali untuk memilih jadwal bus lainnya.
                </p>
              </div>
            </div>
          )}

          <div className="space-y-5">
            {seatsLoading ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-gray-200 bg-gray-50 px-6 py-10 text-center">
                <LoaderCircle className="h-7 w-7 animate-spin text-green-700" />
                <p className="mt-3 text-sm font-semibold text-gray-800">
                  Memuat data kursi
                </p>
                <p className="mt-1 text-xs text-gray-500">Mohon tunggu sebentar.</p>
              </div>
            ) : seatsError ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-red-200 bg-red-50 px-6 py-10 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-red-600 ring-1 ring-red-200">
                  <AlertTriangle className="h-6 w-6" />
                </div>
                <p className="mt-3 text-sm font-semibold text-red-900">
                  Kursi gagal dimuat
                </p>
                <p className="mt-1 max-w-sm text-xs leading-relaxed text-red-700">
                  Data kursi tidak dapat diambil. Periksa koneksi internet Anda,
                  lalu muat ulang kursi.
                </p>
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  onClick={() => refetchSeats()}
                  loading={seatsLoading}
                  className="mt-4"
                >
                  {!seatsLoading && <RefreshCw className="h-4 w-4" />}
                  Muat Ulang Kursi
                </Button>
              </div>
            ) : seats.length === 0 && !isSeatExhausted ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-amber-200 bg-amber-50 px-6 py-10 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-amber-700 ring-1 ring-amber-200">
                  <AlertTriangle className="h-6 w-6" />
                </div>
                <p className="mt-3 text-sm font-semibold text-amber-900">
                  Data kursi belum tersedia
                </p>
                <p className="mt-1 max-w-sm text-xs leading-relaxed text-amber-800">
                  Kursi untuk jadwal ini belum dapat ditampilkan. Silakan muat
                  ulang beberapa saat lagi.
                </p>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => refetchSeats()}
                  loading={seatsLoading}
                  className="mt-4 bg-amber-700 shadow-amber-700/20 hover:bg-amber-800"
                >
                  {!seatsLoading && <RefreshCw className="h-4 w-4" />}
                  Muat Ulang Kursi
                </Button>
              </div>
            ) : (
              <SeatPicker
                seats={seats}
                selected={selectedSeatIds}
                onToggle={toggleSeat}
                disabled={
                  isSeatExhausted ||
                  isBookingClosed ||
                  seatDataUnavailable ||
                  lockingSeats
                }
              />
            )}

            {seatLockExpiresAt && (
              <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
                Kursi dikunci sementara sampai{" "}
                {new Date(seatLockExpiresAt).toLocaleTimeString("id-ID", {
                  hour: "2-digit",
                  minute: "2-digit",
                  timeZone: "Asia/Makassar",
                })}{" "}
                WITA.
              </p>
            )}

            <div className="space-y-3">
              <p className="text-xs font-medium text-gray-600 tracking-wider">
                Data Penumpang ({totalPassenger})
              </p>

              {selectedSeatIds.length === 0 && (
                <p className="rounded-xl border border-dashed border-gray-300 bg-gray-50 px-4 py-5 text-center text-xs text-gray-500">
                  Pilih kursi terlebih dahulu. Form penumpang akan menyesuaikan jumlah kursi.
                </p>
              )}

              {passengers.map((passenger, index) => {
                const seat = seats.find((item) => item.id === selectedSeatIds[index])
                return (
                  <div key={index} className="rounded-xl border border-gray-200 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] font-semibold text-gray-500">
                        Penumpang {index + 1}{index === 0 ? " (kontak utama)" : ""}
                      </p>
                      {seat && (
                        <span className="rounded-full bg-green-50 px-2 py-1 text-[10px] font-bold text-green-700">
                          Kursi {seat.name}
                        </span>
                      )}
                    </div>
                    <div className="mt-2 grid grid-cols-1 gap-2 md:grid-cols-2">
                      <div>
                        <Input
                          type="text"
                          placeholder={`Nama penumpang ${index + 1}`}
                          value={passenger.name}
                          disabled={
                            isSeatExhausted ||
                            isBookingClosed ||
                            seatDataUnavailable ||
                            selectedSeatIds.length === 0
                          }
                          onChange={(e) => updatePassenger(index, "name", e.target.value)}
                          className="h-11"
                        />
                        {passenger.name.trim().length > 0 &&
                          passenger.name.trim().length < 3 && (
                            <p className="mt-1 text-[11px] font-medium text-red-600">
                              Nama minimal 3 karakter.
                            </p>
                          )}
                      </div>
                      <div>
                        <Input
                          type="tel"
                          inputMode="tel"
                          placeholder={
                            index === 0
                              ? "No. WhatsApp (wajib)"
                              : "No. WhatsApp (opsional)"
                          }
                          value={passenger.phoneNumber}
                          disabled={
                            isSeatExhausted ||
                            isBookingClosed ||
                            seatDataUnavailable ||
                            selectedSeatIds.length === 0
                          }
                          onChange={(e) =>
                            updatePassenger(
                              index,
                              "phoneNumber",
                              formatIndonesianPhoneInput(e.target.value)
                            )
                          }
                          onBlur={() => formatPhoneOnBlur(index)}
                          className="h-11"
                        />
                        {passenger.phoneNumber.trim() &&
                          !normalizeIndonesianPhone(passenger.phoneNumber) && (
                            <p className="mt-1 text-[11px] font-medium text-red-600">
                              {INDONESIAN_PHONE_ERROR}
                            </p>
                          )}
                      </div>
                    </div>
                  </div>
                )
              })}
              <p className="text-[11px] text-gray-400">
                Penumpang pertama menjadi kontak utama. Gunakan nomor Indonesia,
                misalnya 0812xxxxxxx atau +62812xxxxxxx.
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                Metode Pembayaran
              </p>
              <div className="flex items-center gap-3 rounded-xl border-2 border-green-600 bg-green-50/60 p-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-green-700 shadow-sm">
                  <QrCode className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-gray-900">QRIS</p>
                  <p className="text-[11px] text-gray-500">
                    Pembayaran online melalui QRIS.
                  </p>
                </div>
                <span className="rounded-full bg-green-700 px-2.5 py-1 text-[10px] font-semibold text-white">
                  Dipilih
                </span>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-xl border border-gray-200 bg-gray-50/60 p-3.5">
              <Checkbox
                id="terms-accepted"
                checked={termsAccepted}
                onCheckedChange={(value) => setTermsAccepted(value === true)}
                className="mt-0.5"
              />
              <Label
                htmlFor="terms-accepted"
                className="cursor-pointer text-[11px] font-normal leading-relaxed text-gray-600"
              >
                Saya menyetujui data pemesan digunakan untuk proses tiket dan
                memahami ketentuan pembatalan/refund yang berlaku.
              </Label>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-gray-200">
            <div className="flex justify-between items-center mb-6">
              <span className="flex items-center gap-2 text-sm text-gray-600 tracking-wider">
                Total Pembayaran
                <ScheduleDiscountBadge percent={data?.discountPercent} />
              </span>
              <span className="text-2xl font-bold text-gray-900">Rp {totalPayment.toLocaleString('id-ID')}</span>
            </div>
            
            <Button
              type="button"
              onClick={() => setConfirmationDialog(true)}
              disabled={!isValid}
              loading={isLoading}
              className="h-12 w-full text-sm"
            >
              {!isLoading && <Ticket className="h-5 w-5" />}
              Pesan & Lanjut ke Pembayaran
            </Button>
          </div>
        </div>
      </section>

      {/* RIGHT: TICKET PREVIEW */}
      <aside className="lg:col-span-2 sticky top-26">
        <div className="sticky top-8">
          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-xs">
            {/* Ticket Header */}
            <div className="bg-gradient-to-tr from-green-600 via-green-700 to-green-900 p-6 text-white rounded-xl shadow-lg">
              {/* Header */}
              <div className="mb-7 flex flex-col items-start gap-1">
                <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/70">
                  Armada
                </span>

                <span className="flex items-center gap-2 text-lg font-bold tracking-wider">
                  {data?.bus?.name ?? 'Nama Bus'}
                  <ScheduleDiscountBadge
                    percent={data?.discountPercent}
                    className="border-white/30 bg-white/15 text-white"
                  />
                </span>
              </div>

              {/* Route */}
              <div className="flex items-center justify-between gap-3">

                {/* Departure */}
                <div className="text-left min-w-0 flex-1">
                  <span className="inline-block mt-2 text-[9px] uppercase tracking-widest text-white/50">
                    Waktu Keberangkatan
                  </span>

                  <div className="flex items-baseline gap-1.5 flex-wrap">
                    <p className="text-2xl sm:text-3xl font-bold text-white tabular-nums">
                      {data?.departureTime
                        ? new Date(data.departureTime).toLocaleTimeString('id-ID', {
                            hour: '2-digit',
                            minute: '2-digit',
                            timeZone: 'Asia/Makassar'
                          })
                        : '--:--'}
                    </p>

                    <span className="text-[10px] font-bold text-green-200 tracking-wide">
                      WITA
                    </span>
                  </div>

                  <p className="text-xs text-white/80 mt-1 truncate font-mono">
                    {data?.departureCity?.name ?? 'Asal'}
                  </p>

                </div>

                {/* Route Icon */}
                <div className="flex flex-col items-center justify-center shrink-0 px-2">
                  <div className="w-10 h-10 rounded-full bg-white/15 border border-white/20 flex items-center justify-center">
                    <ChevronRight className="w-5 h-5 text-white" />
                  </div>
                </div>

                {/* Arrival */}
                <div className="text-right min-w-0 flex-1">
                  <span className="inline-block mt-2 text-[9px] uppercase tracking-widest text-white/50">
                    Waktu Kedatangan
                  </span>

                  <div className="flex items-baseline justify-end gap-1.5 flex-wrap">
                    <p className="text-2xl sm:text-3xl font-bold text-white tabular-nums">
                      {data?.arrivalTime
                        ? new Date(data.arrivalTime).toLocaleTimeString('id-ID', {
                            hour: '2-digit',
                            minute: '2-digit',
                            timeZone: 'Asia/Makassar'
                          })
                        : '--:--'}
                    </p>

                    <span className="text-[10px] font-bold text-green-200 tracking-wide">
                      WITA
                    </span>
                  </div>

                  <p className="text-xs text-white/80 mt-1 truncate font-mono">
                    {data?.arrivalCity?.name ?? 'Tujuan'}
                  </p>

                </div>

              </div>

              {/* Footer */}
              <div className="mt-6 pt-3 border-t border-white/15 flex items-center justify-between">
                <span className="text-[10px] text-white/60">
                  <span className="font-semibold text-green-200">WITA</span>
                  {' '}· Waktu Indonesia Tengah
                </span>

                <span className="text-[10px] font-medium text-white/60">
                  UTC+8
                </span>
              </div>
            </div>


            {/* Ticket Details */}
            <div className="p-6 space-y-6 bg-white">
              <div className="flex justify-between">
                <div className="flex flex-col text-xs gap-1.5">
                  <span className="text-gray-500 tracking-wider">Tanggal Keberangkatan</span>
                  <span className="font-semibold text-gray-800">
                    {new Date(data.departureTime).toLocaleDateString('id-ID', { weekday: 'long', day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Makassar' })}
                  </span>
                </div>
                <div className="flex flex-col text-xs gap-1.5 text-right">
                  <span className="text-gray-500 tracking-wider">Tanggal Kedatangan</span>
                  <span className="font-semibold text-gray-800">
                    {new Date(data.arrivalTime).toLocaleDateString('id-ID', { weekday: 'long', day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Makassar' })}
                  </span>
                </div>
              </div>

              <div>
                <p className="text-xs text-gray-500 tracking-wider mb-2">Fasilitas</p>
                <div className="flex flex-wrap gap-1.5">
                  {data.bus.facilities.map(f => (
                    <span key={f.facility.id} className="px-2.5 py-1 bg-gray-50 text-gray-600 text-[11px] font-medium rounded-md border border-gray-200">
                      {f.facility.name}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* DIALOG 1: KONFIRMASI PEMESANAN */}
      <Dialog open={confirmationDialog} onClose={() => setConfirmationDialog(false)} title="Konfirmasi Pemesanan" busy={isLoading} busyLabel="Memproses pemesanan...">
        <div className="space-y-4">
          <p className="text-gray-600 text-sm">
            Pastikan data pemesan telah sesuai. Anda memilih{" "}
            <b>QRIS</b> untuk <b>{totalPassenger} penumpang</b>.
          </p>
          <div className="bg-gray-50 p-4 rounded-xl border border-gray-100 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-gray-500">Nama Pemesan:</span>
              <span className="font-semibold text-gray-800">{passengerName}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-gray-500">No. WhatsApp:</span>
              <span className="font-mono font-semibold text-gray-800">
                {formatIndonesianPhoneDisplay(passengerPhoneNumber)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Jumlah Tiket:</span>
              <span className="font-semibold text-gray-800">{totalPassenger} Kursi</span>
            </div>
            <div className="space-y-1 border-t border-gray-200 pt-2">
              {passengers.map((passenger, index) => (
                <div key={index} className="flex justify-between gap-3">
                  <span className="text-gray-500">Penumpang {index + 1}:</span>
                  <span className="text-right">
                    <span className="block font-semibold text-gray-800">{passenger.name}</span>
                    <span className="block font-mono text-[10px] text-gray-400">
                      {formatIndonesianPhoneDisplay(passenger.phoneNumber)}
                    </span>
                  </span>
                </div>
              ))}
            </div>
            <div className="flex justify-between pt-2 border-t border-gray-200 text-sm">
              <span className="font-semibold text-gray-700">Total Tagihan:</span>
              <span className="font-bold text-green-700">Rp {totalPayment.toLocaleString('id-ID')}</span>
            </div>
          </div>
          {turnstileSiteKey && (
            <div className="flex justify-center">
              <TurnstileWidget
                resetKey={`booking-${turnstileReset}`}
                onVerify={setTurnstileToken}
                onExpire={() => setTurnstileToken("")}
              />
            </div>
          )}

          <div className="flex justify-end gap-3 pt-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmationDialog(false)}
            >
              Batal
            </Button>
            <Button
              type="button"
              onClick={handleSubmit}
              disabled={!captchaReady}
              loading={isLoading}
            >
              {!isLoading && <QrCode className="h-4 w-4" />}
              Lanjut ke Pembayaran
            </Button>
          </div>
        </div>
      </Dialog>

      {/* DIALOG 2: PEMBAYARAN QRIS */}
      <Dialog 
        open={paymentDialog} 
        onClose={closePaymentDialog}
        busy={isCheckingPayment}
        busyLabel="Memeriksa status pembayaran..."
        title={paymentStatus === "PAID" ? "Pembayaran Berhasil" : "Pembayaran QRIS"}
        subtitle={
          paymentStatus === "PAID"
            ? "Tiket Anda sudah siap"
            : "Pindai kode QRIS menggunakan e-Wallet atau m-Banking"
        }
      >
        {/* VIEW 1: STATUS SUKSES (PAID) */}
        {paymentStatus === "PAID" ? (
          <div className="text-center space-y-5 py-2">
            <div className="w-16 h-16 bg-green-100 text-green-700 rounded-full flex items-center justify-center mx-auto ring-8 ring-green-50 animate-pulse">
              <CheckCircle2 className="w-9 h-9" />
            </div>

            <div>
              <h3 className="text-lg font-bold text-gray-900">Pembayaran Berhasil!</h3>
              <p className="text-xs text-gray-500 mt-1">
                Kursi Anda telah berhasil diamankan. Tiket sudah terbit dan
                siap ditunjukkan kepada Kernet.
              </p>
              <div className="mt-2 text-[11px] text-gray-500">
                Kode booking:{" "}
                <span className="font-mono font-semibold text-gray-800">
                  {createdBooking?.bookingCode}
                </span>
              </div>
            </div>

            <div className="bg-gray-50 p-4 rounded-xl border border-gray-100 text-xs space-y-2 text-left">
              <div className="flex justify-between">
                <span className="text-gray-500">Nama Penumpang</span>
                <span className="font-semibold text-gray-800">{passengerName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Total Kursi</span>
                <span className="font-semibold text-gray-800">{totalPassenger} orang</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Metode Pembayaran</span>
                <span className="font-semibold text-green-700">QRIS</span>
              </div>
            </div>

            <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-left text-xs">
              <p className="font-semibold text-green-900">Tiket Anda sudah siap</p>
              <p className="mt-1 leading-relaxed text-green-800">
                Lihat atau unduh tiket, lalu tunjukkan tiket tersebut kepada
                Kernet saat keberangkatan.
              </p>
            </div>

            {ticketPdfUrl ? (
              <div className="space-y-2">
                <a
                  href={ticketPdfUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-green-700 py-3 text-xs font-semibold text-white transition hover:bg-green-800"
                >
                  <FileText className="h-4 w-4" />
                  Lihat Tiket
                </a>
                <a
                  href={`${ticketPdfUrl}&download=1`}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-green-200 bg-white py-2.5 text-xs font-semibold text-green-800 transition hover:bg-green-50"
                >
                  <Download className="h-4 w-4" />
                  Unduh Tiket
                </a>
              </div>
            ) : (
              <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
                Tiket sedang disiapkan. Tutup dialog lalu buka kembali halaman
                tiket beberapa saat lagi.
              </p>
            )}

            <div className="flex flex-col gap-2 sm:flex-row">
              <Button type="button" variant="outline" onClick={handleCopyBookingCode} className="flex-1">
                <Copy className="h-4 w-4" />
                Salin Kode Booking
              </Button>
              <Button type="button" onClick={closePaymentDialog} className="flex-1">
                Tutup
              </Button>
            </div>
          </div>
        ) : bookingClosed ? (
          /* VIEW 2: PEMESANAN DIHAPUS */
          <div className="text-center space-y-5 py-2">
            <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto">
              <AlertTriangle className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-gray-900">Pemesanan Ditutup</h3>
              <p className="text-xs text-gray-500 mt-1">
                Batas waktu konfirmasi/pembayaran telah berakhir dan data pemesanan
                telah dihapus. Silakan lakukan pemesanan ulang.
              </p>
            </div>
            <Button
              type="button"
              onClick={() => {
                setPaymentDialog(false);
                window.location.reload();
              }}
              className="w-full"
            >
              Pesan Ulang
            </Button>
          </div>
        ) : (
          /* VIEW 3B: ACTIVE QRIS PAYMENT */
          <div className="space-y-4 text-center">
            {/* Amount Box */}
            <div className="bg-gray-50/80 p-3 rounded-xl border border-gray-100 flex items-center justify-between">
              <span className="text-xs text-gray-500">Total Tagihan:</span>
              <span className="text-lg font-bold text-gray-900">
                Rp {totalPayment.toLocaleString('id-ID')}
              </span>
            </div>

            {/* QR Image Box */}
            <div className="relative inline-block p-3 bg-white rounded-2xl border-2 border-dashed border-gray-200 shadow-sm">
              {qrisData?.qrCodeUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={qrisData.qrCodeUrl}
                  alt="QRIS"
                  className="w-48 h-48 sm:w-52 sm:h-52 object-contain rounded-lg mx-auto"
                />
              ) : (
                <div className="w-48 h-48 flex items-center justify-center bg-gray-100 rounded-lg">
                  <QrCode className="w-16 h-16 text-gray-400 animate-pulse" />
                </div>
              )}

              {/* Mode Badge */}
              <div className="absolute top-1 left-1/2 -translate-x-1/2 -translate-y-1/2">
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-700 text-white text-[10px] font-semibold tracking-wide uppercase shadow-xs">
                  QRIS
                </span>
              </div>
            </div>

            {/* Countdown Timer */}
            <CountdownTimer
              targetDate={expiresAt}
              label="Sisa Waktu Pembayaran"
              variant="amber"
            />

            {/* Action Buttons */}
            <div className="pt-2 space-y-2">
              <div className="grid grid-cols-2 gap-2">
                {qrisData?.qrCodeUrl && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={downloadQrCode}
                    className="w-full"
                  >
                    <Download className="h-4 w-4" />
                    Unduh QR
                  </Button>
                )}

                {qrisData?.actionUrl && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      navigator.clipboard.writeText(qrisData.actionUrl);
                      toast.success("Action URL berhasil disalin!");
                    }}
                    className="w-full"
                  >
                    <Copy className="h-4 w-4" />
                    Salin URL
                  </Button>
                )}
              </div>

              <Button
                type="button"
                onClick={() => checkStatus(true)}
                loading={isCheckingPayment}
                className="w-full"
              >
                {!isCheckingPayment && <CheckCircle2 className="h-4 w-4" />}
                Cek Status Pembayaran
              </Button>
            </div>
          </div>
        )}
      </Dialog>
        </div>
      </main>
      <Footer />
    </div>
  )
}