"use client"

import { forwardRef, useCallback, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import type { DateRange } from "react-day-picker"
import api from "@/lib/axios"
import { useFetch } from "@/hooks/useFetch"
import { DashboardPageHeader, Dialog, Loading, SortControl, TablePagination } from "@/components"
import TableActionMenu from "@/components/dashboard/TableActionMenu"
import HistoryTimeline from "@/components/dashboard/HistoryTimeline"
import TableTimestamp from "@/components/dashboard/TableTimestamp"
import { Calendar as CalendarPicker } from "@/components/shadcn/calendar"
import { Checkbox } from "@/components/shadcn/checkbox"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/shadcn/popover"
import { Badge } from "@/components/shadcn/badge"
import { Input } from "@/components/shadcn/input"
import { Textarea } from "@/components/shadcn/textarea"
import { dateKeyWITA } from "@/lib/wita-date"
import {
  getActorName,
  getActorTypeBadge,
  getActorTypeLabel,
  getHistoryActionLabel,
} from "@/lib/history-meta"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shadcn/select"
import SeatPicker, { type ScheduleSeatView } from "@/components/booking/SeatPicker"
import { getTicketStatusMeta, getTicketPaymentStatusMeta } from "@/lib/ticket-status"
import {
  CANCELLED_REASONS,
  REFUND_REASONS,
  getReasonLabel,
  validateReasonForStatus,
} from "@/data/booking-reasons"
import { toast } from "sonner"
import { motion, AnimatePresence } from "motion/react"
import {
  LayoutGrid,
  List,
  Plus,
  Pencil,
  Trash2,
  Lock,
  Bus,
  MapPin,
  Clock,
  Users,
  Banknote,
  Phone,
  FileText,
  RefreshCw,
  ArrowRight,
  Loader2,
  Search,
  X,
  ChevronDown,
  TicketCheck,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Eye,
  FileDown,
  Calendar,
  Download,
  FileSpreadsheet,
  Armchair,
} from "lucide-react"

// ── Types ─────────────────────────────────────────────────────────────────────
type BookingStatus =
  | "WAITING"
  | "CONFIRMED"
  | "PENDING"
  | "PAID"
  | "CANCELLED"
  | "REFUNDED"

type ViewMode = "table" | "card"

type ExportBooking = {
  id: string
  bookingCode: string
  name: string
  phoneNumber: string
  totalPeople: number
  totalPrice: number
  status: string
  paidAt: string | null
  paymentMethod: string | null
}

type ExportSchedules = {
  scheduleId: string
  departureTime: string
  arrivalTime: string
  departureDate: string
  departureTimeLabel: string
  price: number
  bookings: ExportBooking[]
}

type ExportRoute = {
  route: string
  departureCity: string
  arrivalCity: string
  schedules: ExportSchedules[]
}

type ExportGroup = {
  busId: string
  bus: string
  operator: string
  routes: ExportRoute[]
}

type ExportPreview = {
  filters: { startDate: string | null; endDate: string | null }
  summary: {
    totalBookings: number
    totalPassengers: number
    totalRevenue: number
  }
  groups: ExportGroup[]
}

type Booking = {
  id: string
  bookingCode: string
  name: string
  phoneNumber: string
  totalPeople: number
  totalPrice: number
  status: BookingStatus
  notes: string | null
  paidAt: string | null
  createdAt: string
  updatedAt: string
  paymentProvider: string | null
  paymentMethod: string | null
  paymentRef: string | null
  statusNote: string | null
  cancelReason: string | null
  cancelReasonCode: string | null
  cancelReasonNote: string | null
  refundReason: string | null
  refundReasonCode: string | null
  refundReasonNote: string | null
  confirmedAt: string | null
  refundedAt: string | null
  schedule: {
    id: string
    price: number
    departureTime: string
    arrivalTime: string
    departureCity: { name: string }
    arrivalCity: { name: string }
    bus: { name: string }
  }
}

type Schedule = {
  id: string
  departureTime: string
  arrivalTime: string
  price: number
  seat_available: number
  departureCity: { name: string }
  arrivalCity: { name: string }
  bus: { name: string }
}

// ── Constants ─────────────────────────────────────────────────────────────────
const STATUS_META: Record<
  BookingStatus,
  { label: string; pill: string; icon: React.ReactNode; dot: string }
> = {
  WAITING: {
    label: "Menunggu Konfirmasi",
    pill: "bg-amber-100 text-amber-700 border-amber-200",
    icon: <Clock className="w-3 h-3" />,
    dot: "bg-amber-400",
  },
  CONFIRMED: {
    label: "Terkonfirmasi",
    pill: "bg-cyan-100 text-cyan-700 border-cyan-200",
    icon: <CheckCircle2 className="w-3 h-3" />,
    dot: "bg-cyan-500",
  },
  PENDING: {
    label: "Menunggu Pembayaran",
    pill: "bg-orange-100 text-orange-700 border-orange-200",
    icon: <Clock className="w-3 h-3" />,
    dot: "bg-orange-500",
  },
  PAID: {
    label: "Lunas",
    pill: "bg-green-100 text-green-700 border-green-200",
    icon: <CheckCircle2 className="w-3 h-3" />,
    dot: "bg-green-500",
  },
  CANCELLED: {
    label: "Dibatalkan",
    pill: "bg-red-100 text-red-700 border-red-200",
    icon: <XCircle className="w-3 h-3" />,
    dot: "bg-red-500",
  },
  REFUNDED: {
    label: "Dana Dikembalikan",
    pill: "bg-teal-100 text-teal-700 border-teal-200",
    icon: <CheckCircle2 className="w-3 h-3" />,
    dot: "bg-teal-500",
  },
}

const STATUS_FILTER_LIST: { value: BookingStatus | ""; label: string }[] = [
  { value: "", label: "Semua" },
  { value: "WAITING", label: "Menunggu Konfirmasi" },
  { value: "CONFIRMED", label: "Terkonfirmasi" },
  { value: "PENDING", label: "Menunggu Pembayaran" },
  { value: "PAID", label: "Lunas" },
  { value: "CANCELLED", label: "Dibatalkan" },
  { value: "REFUNDED", label: "Dana Dikembalikan" },
]

const NEXT_STATUS_OPTIONS: Record<BookingStatus, BookingStatus[]> = {
  WAITING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["CANCELLED"],
  PENDING: ["PAID", "CANCELLED"],
  PAID: [],
  CANCELLED: [],
  REFUNDED: [],
}

const REFUNDABLE_STATUSES = new Set<BookingStatus>(["PAID"])

function canRefund(booking: Booking) {
  return REFUNDABLE_STATUSES.has(booking.status)
}

function refundActionLabel(_booking?: Booking) {
  return "Refund"
}

const PAYMENT_METHODS = ["QRIS", "CASH", "TRANSFER"]

// ── Helpers ───────────────────────────────────────────────────────────────────
function fmt(date: string) {
  return new Date(date).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
}
function fmtTime(date: string) {
  return new Date(date).toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Makassar",
  })
}
function fmtCurrency(n: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(n)
}

function bookingReason(booking: Booking) {
  if (booking.status === "CANCELLED") {
    return {
      code: booking.cancelReasonCode,
      label: getReasonLabel(booking.cancelReasonCode) || booking.cancelReason,
      note: booking.cancelReasonNote,
    }
  }
  if (booking.status === "REFUNDED") {
    return {
      code: booking.refundReasonCode,
      label: getReasonLabel(booking.refundReasonCode) || booking.refundReason,
      note: booking.refundReasonNote,
    }
  }
  return {
    code: null,
    label: null,
    note: booking.statusNote,
  }
}

function todayWITA() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Makassar",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date())

  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? ""
  return `${get("year")}-${get("month")}-${get("day")}`
}

// ── Sub-components ────────────────────────────────────────────────────────────
function StatusBadge({ status }: { status: BookingStatus }) {
  const m = STATUS_META[status]
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${m.pill}`}
    >
      {m.icon}
      {m.label}
    </span>
  )
}

// Tombol bergaya (bukan native HTML button polos)
const Btn = forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: "primary" | "danger" | "ghost" | "outline"
    size?: "sm" | "md"
    loading?: boolean
  }
>(function Btn(
  {
    children,
    disabled,
    variant = "primary",
    size = "md",
    className = "",
    type = "button",
    loading,
    ...props
  },
  ref
) {
  const base =
    "inline-flex items-center justify-center gap-1.5 font-medium rounded-xl transition-all active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 disabled:opacity-50 disabled:pointer-events-none cursor-pointer select-none"

  const sizes = { sm: "px-3 py-1.5 text-xs", md: "px-4 py-2 text-sm" }

  const variants = {
    primary:
      "bg-gradient-to-tr from-green-600 via-green-700 to-green-900 text-white shadow-sm shadow-green-700/20 hover:from-green-700 hover:to-green-950 focus-visible:ring-green-500",
    danger:
      "bg-gradient-to-tr from-red-500 to-red-700 text-white shadow-sm shadow-red-600/20 hover:from-red-600 hover:to-red-800 focus-visible:ring-red-500",
    ghost:
      "text-gray-600 hover:bg-gray-100 hover:text-gray-900 focus-visible:ring-gray-400",
    outline:
      "border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 hover:border-gray-300 focus-visible:ring-gray-400",
  }

  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={`${base} ${sizes[size]} ${variants[variant]} ${className}`}
      {...props}
    >
      {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
      {children}
    </button>
  )
})

// Field label + input wrapper
function Field({
  label,
  required,
  children,
}: {
  label: string
  required?: boolean
  children: React.ReactNode
}) {
  return (
    <div className="space-y-1.5">
      <label className="text-xs font-semibold text-gray-700">
        {label}
        {required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      {children}
    </div>
  )
}

// Input style class
const INPUT =
  "w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 outline-none focus:border-green-600 focus:ring-4 focus:ring-green-600/10 transition-all disabled:opacity-60 disabled:bg-gray-50"

// ── Card View ─────────────────────────────────────────────────────────────────
function BookingCard({
  booking,
  onEdit,
  onDelete,
  onRefund,
  onDetail,
  onPdf,
}: {
  booking: Booking
  onEdit: (b: Booking) => void
  onDelete: (b: Booking) => void
  onRefund: (b: Booking) => void
  onDetail: (b: Booking) => void
  onPdf: (b: Booking) => void
}) {
  const canEdit = NEXT_STATUS_OPTIONS[booking.status].length > 0

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.25 }}
      className="group relative bg-white rounded-2xl border border-gray-200 shadow-sm hover:shadow-md hover:border-gray-300 transition-all overflow-hidden"
    >
      {/* Top stripe */}
      <div
        className={`h-1 w-full ${STATUS_META[booking.status].dot} opacity-70`}
      />

      <div className="p-5">
        {/* Header row */}
        <div className="flex items-start justify-between gap-2 mb-3">
          <div>
            <p className="text-[11px] text-gray-400 font-medium tracking-wider uppercase mb-0.5">
              Kode Booking
            </p>
            <p className="text-base font-bold text-gray-900 tracking-tight">
              {booking.bookingCode}
            </p>
          </div>
          <StatusBadge status={booking.status} />
        </div>

        {/* Passenger */}
        <div className="flex items-center gap-2 mb-3 p-2.5 rounded-xl bg-gray-50 border border-gray-100">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-green-50 to-emerald-100 border border-green-200/60 flex items-center justify-center shrink-0">
            <Users className="w-4 h-4 text-green-700" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-gray-800 truncate">{booking.name}</p>
            <p className="text-[11px] text-gray-500 flex items-center gap-1">
              <Phone className="w-3 h-3" />
              {booking.phoneNumber}
            </p>
          </div>
          <div className="ml-auto shrink-0 text-right">
            <p className="text-[11px] text-gray-400">Penumpang</p>
            <p className="text-sm font-bold text-gray-700">{booking.totalPeople} org</p>
          </div>
        </div>

        {/* Route */}
        <div className="mb-3">
          <div className="flex items-center gap-1.5 text-xs text-gray-500 mb-1">
            <Bus className="w-3.5 h-3.5 text-gray-400" />
            <span className="font-medium text-gray-700">{booking.schedule.bus.name}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-green-600 shrink-0" />
            <span className="text-sm font-medium text-gray-800">
              {booking.schedule.departureCity.name}
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-gray-400 shrink-0" />
            <span className="text-sm font-medium text-gray-800">
              {booking.schedule.arrivalCity.name}
            </span>
          </div>
        </div>

        {/* Time */}
        <div className="flex items-center gap-1.5 text-xs text-gray-500 mb-4">
          <Calendar className="w-3.5 h-3.5" />
          <span>
            {fmt(booking.schedule.departureTime)} · {fmtTime(booking.schedule.departureTime)} WITA
          </span>
        </div>

        {(() => {
          const reason = bookingReason(booking)
          if (!reason.label && !reason.note) return null
          return (
            <p className="mb-3 text-[11px] text-gray-500">
              Alasan: <span className="font-medium text-gray-700">{reason.label || "-"}</span>
              {reason.note ? ` — ${reason.note}` : ""}
            </p>
          )
        })()}

        {/* Footer: price + actions */}
        <div className="flex items-center justify-between pt-3 border-t border-gray-100">
          <div>
            <p className="text-[11px] text-gray-400">Total</p>
            <p className="text-sm font-bold text-gray-900">{fmtCurrency(booking.totalPrice)}</p>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            <Btn
              variant="outline"
              size="sm"
              onClick={() => onDetail(booking)}
            >
              <Eye className="w-3.5 h-3.5" />
              Detail
            </Btn>
            {booking.status === "PAID" && (
              <Btn
                variant="outline"
                size="sm"
                onClick={() => onPdf(booking)}
              >
                <FileDown className="w-3.5 h-3.5" />
                PDF
              </Btn>
            )}
            {canRefund(booking) && (
              <Btn
                id={`btn-refund-${booking.id}`}
                variant="danger"
                size="sm"
                onClick={() => onRefund(booking)}
              >
                {refundActionLabel(booking)}
              </Btn>
            )}
            {canEdit ? (
              <Btn
                id={`btn-edit-${booking.id}`}
                variant="outline"
                size="sm"
                onClick={() => onEdit(booking)}
              >
                <Pencil className="w-3.5 h-3.5" />
                Edit
              </Btn>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] text-gray-400 px-2.5 py-1.5 rounded-xl border border-dashed border-gray-200">
                <Lock className="w-3 h-3" />
                Terkunci
              </span>
            )}
            {booking.status === "WAITING" && (
              <Btn
                id={`btn-delete-${booking.id}`}
                variant="ghost"
                size="sm"
                onClick={() => onDelete(booking)}
                className="text-red-500 hover:bg-red-50 hover:text-red-700"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </Btn>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  )
}

// ── Main Page ─────────────────────────────────────────────────────────────────
const BLANK_ADD_FORM = {
  scheduleId: "",
  name: "",
  phoneNumber: "",
  totalPeople: 1,
  paymentMethod: "CASH",
  paymentStatus: "PAID",
  notes: "",
}

export default function BookingsPage() {
  const router = useRouter()
  const [viewMode, setViewMode] = useState<ViewMode>("table")
  const [filters, setFilters] = useState({
    page: 1,
    limit: 10,
    search: "",
    status: "",
    sortBy: "createdAt",
    sortDir: "desc" as "asc" | "desc",
  })
  const [searchInput, setSearchInput] = useState("")

  const { data, loading, refetch } = useFetch<{ data: Booking[]; total: number }>(
    "/api/bookings",
    filters
  )
  const bookings = data?.data ?? []
  const totalPages = data ? Math.ceil(data.total / filters.limit) : 0

  // Modal state
  const [modal, setModal] = useState<"add" | "edit" | "delete" | "export" | "refund" | "detail" | null>(null)
  const [selected, setSelected] = useState<Booking | null>(null)
  const [detailData, setDetailData] = useState<any>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [reassignOpen, setReassignOpen] = useState(false)
  const [reassignSeats, setReassignSeats] = useState<ScheduleSeatView[]>([])
  const [reassignSeatIds, setReassignSeatIds] = useState<string[]>([])
  const [reassignLoading, setReassignLoading] = useState(false)
  const [openTicketHistory, setOpenTicketHistory] = useState<Record<string, boolean>>({})
  const [editStatus, setEditStatus] = useState<BookingStatus>("WAITING")
  const [editPaymentMethod, setEditPaymentMethod] = useState("QRIS")
  const [editPaymentRef, setEditPaymentRef] = useState("")
  const [editNotes, setEditNotes] = useState("")
  const [editReasonCode, setEditReasonCode] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [refundReasonCode, setRefundReasonCode] = useState("")
  const [refundReasonNote, setRefundReasonNote] = useState("")
  const [refundTickets, setRefundTickets] = useState<any[]>([])
  const [refundSubmitting, setRefundSubmitting] = useState(false)
  const [refundLoading, setRefundLoading] = useState(false)

  // Export state
  const [exportStart, setExportStart] = useState("")
  const [exportEnd, setExportEnd] = useState("")
  const [exportStatuses, setExportStatuses] = useState<string[]>(["PAID"])
  const [exportPreview, setExportPreview] = useState<ExportPreview | null>(null)
  const [exportLoading, setExportLoading] = useState(false)
  const [exportDownloading, setExportDownloading] = useState(false)
  const [exportError, setExportError] = useState<string | null>(null)

  // Add form
  const [addForm, setAddForm] = useState(BLANK_ADD_FORM)
  const [addPassengers, setAddPassengers] = useState<
    { name: string; phoneNumber: string }[]
  >([])
  const [manualSeats, setManualSeats] = useState<ScheduleSeatView[]>([])
  const [manualSeatIds, setManualSeatIds] = useState<string[]>([])
  const [schedules, setSchedules] = useState<Schedule[]>([])
  const [loadingSchedules, setLoadingSchedules] = useState(false)

  // Computed price preview for add form
  const selectedSchedule = schedules.find((s) => s.id === addForm.scheduleId)
  const previewTotal = selectedSchedule
    ? selectedSchedule.price * manualSeatIds.length
    : 0

  // Fetch operator's schedules when add modal opens
  useEffect(() => {
    if (modal !== "add") return
    setLoadingSchedules(true)
    api
      .get<{ data: Schedule[] }>("/api/bookings/manual")
      .then((r) => setSchedules(r.data.data))
      .catch(() => toast.error("Gagal memuat jadwal."))
      .finally(() => setLoadingSchedules(false))
  }, [modal])

  useEffect(() => {
    if (modal !== "add" || !addForm.scheduleId) {
      setManualSeats([])
      setManualSeatIds([])
      return
    }

    api
      .get<{ data: { seats: ScheduleSeatView[] } }>(
        `/api/schedules/${addForm.scheduleId}/seats`
      )
      .then((response) => {
        setManualSeats(response.data?.data?.seats || [])
        setManualSeatIds([])
      })
      .catch(() => toast.error("Gagal memuat kursi jadwal."))
  }, [modal, addForm.scheduleId])

  useEffect(() => {
    setAddPassengers((current) =>
      manualSeatIds.map(
        (_, index) => current[index] || { name: "", phoneNumber: "" }
      )
    )
  }, [manualSeatIds])

  // Search debounce
  useEffect(() => {
    const t = setTimeout(() => {
      setFilters((p) => ({ ...p, search: searchInput, page: 1 }))
    }, 350)
    return () => clearTimeout(t)
  }, [searchInput])

  const openEdit = useCallback((b: Booking) => {
    setSelected(b)
    const nextOpts = NEXT_STATUS_OPTIONS[b.status]
    setEditStatus(nextOpts[0] ?? b.status)
    setEditPaymentMethod(
      b.paymentMethod && b.paymentMethod !== "QRIS_STATIC" ? b.paymentMethod : "QRIS"
    )
    setEditPaymentRef("")
    setEditNotes("")
    setEditReasonCode("")
    setModal("edit")
  }, [])

  const openDelete = useCallback((b: Booking) => {
    setSelected(b)
    setModal("delete")
  }, [])

  const closeModal = useCallback(() => {
    setModal(null)
    setSelected(null)
    setAddForm(BLANK_ADD_FORM)
    setAddPassengers([])
    setManualSeats([])
    setManualSeatIds([])
    setEditPaymentRef("")
    setEditNotes("")
    setEditReasonCode("")
    setRefundReasonCode("")
    setRefundReasonNote("")
    setRefundTickets([])
  }, [])

  const openExport = useCallback(() => {
    setExportStart("")
    setExportEnd("")
    setExportStatuses(["PAID"])
    setExportPreview(null)
    setExportError(null)
    setModal("export")
  }, [])

  // ── Add booking manual ──────────────────────────────────────────────────────
  async function handleAdd() {
    if (
      !addForm.scheduleId ||
      manualSeatIds.length < 1 ||
      addPassengers.length !== manualSeatIds.length ||
      addPassengers.some((passenger) => !passenger.name.trim()) ||
      !addPassengers[0]?.phoneNumber.trim()
    ) {
      toast.error("Pilih kursi dan isi nama semua penumpang serta HP kontak utama.")
      return
    }
    setSubmitting(true)
    try {
      await api.post("/api/bookings/manual", {
        ...addForm,
        name: addPassengers[0].name.trim(),
        phoneNumber: addPassengers[0].phoneNumber.trim(),
        passengers: addPassengers.map((passenger) => ({
          name: passenger.name.trim(),
          phoneNumber: passenger.phoneNumber.trim() || null,
        })),
        seatIds: manualSeatIds,
        totalPeople: addPassengers.length,
      })
      toast.success("Booking manual berhasil dibuat!")
      closeModal()
      refetch()
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        "Gagal membuat booking."
      toast.error(msg)
    } finally {
      setSubmitting(false)
    }
  }

  // ── Edit status ─────────────────────────────────────────────────────────────
  async function handleEdit() {
    if (!selected) return

    const reasonValidation = validateReasonForStatus(
      editStatus,
      editReasonCode,
      editNotes
    )
    if (!reasonValidation.valid) {
      toast.error(reasonValidation.message || "Alasan tidak valid.")
      return
    }

    setSubmitting(true)
    try {
      await api.put(`/api/bookings/${selected.id}`, {
        status: editStatus,
        paymentMethod: editStatus === "PAID" ? editPaymentMethod : undefined,
        paymentRef: editStatus === "PAID" ? editPaymentRef : undefined,
        notes: editNotes || undefined,
        reasonCode: editReasonCode || undefined,
        reasonNote: editNotes || undefined,
      })
      toast.success(
        editStatus === "CONFIRMED"
          ? "Booking dikonfirmasi. Status berlanjut ke Menunggu Pembayaran."
          : `Status berhasil diubah ke ${STATUS_META[editStatus].label}.`
      )
      closeModal()
      refetch()
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        "Gagal mengubah status."
      toast.error(msg)
    } finally {
      setSubmitting(false)
    }
  }

  // ── Delete ──────────────────────────────────────────────────────────────────
  async function handleDelete() {
    if (!selected) return
    setSubmitting(true)
    try {
      await api.delete(`/api/bookings/${selected.id}`)
      toast.success("Booking berhasil dihapus.")
      closeModal()
      refetch()
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        "Gagal menghapus booking."
      toast.error(msg)
    } finally {
      setSubmitting(false)
    }
  }

  // ── Ekspor CSV ──────────────────────────────────────────────────────────────
  function buildExportQuery(preview: boolean) {
    const params = new URLSearchParams()
    if (exportStart) params.set("startDate", exportStart)
    if (exportEnd) params.set("endDate", exportEnd)
    if (exportStatuses.length > 0) params.set("statuses", exportStatuses.join(","))
    if (preview) params.set("preview", "1")
    return params.toString()
  }

  async function handleExportPreview() {
    setExportLoading(true)
    setExportError(null)
    try {
      const res = await api.get<ExportPreview>(
        `/api/bookings/export?${buildExportQuery(true)}`
      )
      setExportPreview(res.data)
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || "Gagal memuat preview export."
      setExportError(msg)
      setExportPreview(null)
    } finally {
      setExportLoading(false)
    }
  }

  async function handleExportDownload() {
    setExportDownloading(true)
    setExportError(null)
    try {
      const response = await api.get(
        `/api/bookings/export?${buildExportQuery(false)}`,
        { responseType: "blob" }
      )

      const blob = new Blob([response.data], {
        type: "text/csv;charset=utf-8",
      })
      const disposition = String(
        response.headers?.["content-disposition"] || ""
      )
      const match = disposition.match(/filename="?([^"]+)"?/)
      const filename = match?.[1] || "boeingbus-laporan-booking.csv"

      const url = URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = url
      link.download = filename
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || "Gagal mengunduh laporan."
      setExportError(msg)
      toast.error(msg)
    } finally {
      setExportDownloading(false)
    }
  }

  const openDetail = useCallback(async (booking: Booking) => {
    setSelected(booking)
    setModal("detail")
    setDetailLoading(true)
    setDetailData(null)
    setOpenTicketHistory({})
    try {
      const res = await api.get(`/api/bookings/${booking.id}`)
      setDetailData(res.data.data)
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Gagal memuat detail booking.")
      setModal(null)
    } finally {
      setDetailLoading(false)
    }
  }, [])

  const openPdf = useCallback((booking: Booking) => {
    window.open(`/api/bookings/${booking.id}/pdf`, "_blank", "noopener,noreferrer")
  }, [])

  const openReassignSeats = useCallback(async () => {
    if (!detailData?.scheduleId) return
    setReassignLoading(true)
    try {
      const response = await api.get<{ data: { seats: ScheduleSeatView[] } }>(
        `/api/schedules/${detailData.scheduleId}/seats`
      )
      setReassignSeats(response.data?.data?.seats || [])
      setReassignSeatIds(
        (detailData.seatPreferences || []).map((item: any) => item.scheduleSeatId)
      )
      setReassignOpen(true)
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Gagal memuat kursi.")
    } finally {
      setReassignLoading(false)
    }
  }, [detailData])

  async function saveReassignedSeats() {
    if (!detailData?.id) return
    if (reassignSeatIds.length !== detailData.totalPeople) {
      toast.error("Jumlah kursi harus sama dengan jumlah penumpang.")
      return
    }
    setReassignLoading(true)
    try {
      await api.put(`/api/bookings/${detailData.id}/seats`, {
        seatIds: reassignSeatIds,
      })
      toast.success("Kursi booking berhasil diperbarui.")
      setReassignOpen(false)
      const refreshed = await api.get(`/api/bookings/${detailData.id}`)
      setDetailData(refreshed.data.data)
      refetch()
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Gagal reassign kursi.")
    } finally {
      setReassignLoading(false)
    }
  }

  const openRefund = useCallback(async (booking: Booking) => {
    setSelected(booking)
    const previousReason = REFUND_REASONS.some(
      (reason) => reason.code === booking.refundReasonCode
    )
      ? booking.refundReasonCode || ""
      : ""
    setRefundReasonCode(previousReason)
    setRefundReasonNote(booking.refundReasonNote || booking.refundReason || "")
    setModal("refund")
    setRefundLoading(true)

    try {
      const response = await api.get(`/api/bookings/${booking.id}`)
      const tickets = response.data?.data?.tickets || []
      setRefundTickets(tickets)
    } catch {
      setRefundTickets([])
    } finally {
      setRefundLoading(false)
    }
  }, [])

  async function handleRefund() {
    if (!selected) return

    if (refundTickets.length === 0) {
      toast.error("Booking tidak memiliki tiket untuk direfund.")
      return
    }

    const validation = validateReasonForStatus(
      "REFUNDED",
      refundReasonCode,
      refundReasonNote
    )
    if (!validation.valid) {
      toast.error(validation.message || "Alasan refund tidak valid.")
      return
    }

    setRefundSubmitting(true)
    try {
      await api.post(`/api/bookings/${selected.id}/refund`, {
        reasonCode: refundReasonCode,
        reasonNote: refundReasonNote,
      })
      toast.success("Refund berhasil diproses untuk seluruh tiket.")
      closeModal()
      refetch()
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || "Gagal memproses refund."
      toast.error(msg)
      closeModal()
      refetch()
    } finally {
      setRefundSubmitting(false)
    }
  }

  const canEdit = selected ? NEXT_STATUS_OPTIONS[selected.status].length > 0 : false
  const nextOpts = selected ? NEXT_STATUS_OPTIONS[selected.status] : []

  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <section className="space-y-5">
      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <DashboardPageHeader
        title="Manajemen Pemesanan"
        description="Kelola pemesanan tiket penumpang armada Anda"
        primaryActions={
          <Btn
            id="btn-add-booking-top"
            variant="primary"
            size="md"
            onClick={() => setModal("add")}
          >
            <Plus className="w-4 h-4" />
            Tambah Pesanan
          </Btn>
        }
        actions={
          <>
          {/* View toggle */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-gray-100 border border-gray-200">
            <button
              id="btn-view-table"
              onClick={() => setViewMode("table")}
              aria-label="Tampilan tabel"
              className={`p-2 rounded-lg transition-all cursor-pointer ${
                viewMode === "table"
                  ? "bg-white text-gray-900 shadow-sm"
                  : "text-gray-500 hover:text-gray-700"
              }`}
            >
              <List className="w-4 h-4" />
            </button>
            <button
              id="btn-view-card"
              onClick={() => setViewMode("card")}
              aria-label="Tampilan kartu"
              className={`p-2 rounded-lg transition-all cursor-pointer ${
                viewMode === "card"
                  ? "bg-white text-gray-900 shadow-sm"
                  : "text-gray-500 hover:text-gray-700"
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
          </div>

          <Btn
            id="btn-refresh"
            variant="outline"
            size="sm"
            onClick={refetch}
            loading={loading}
          >
            {!loading && <RefreshCw className="w-3.5 h-3.5" />}
            Muat Ulang
          </Btn>

          <Btn
            id="btn-export-csv"
            variant="outline"
            size="sm"
            onClick={openExport}
          >
            <Download className="w-3.5 h-3.5" />
            Ekspor Laporan
          </Btn>

          </>
        }
      />

      {/* ── Filter Bar ─────────────────────────────────────────────────────── */}
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between xl:gap-4">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
            <Input
              id="search-bookings"
              type="text"
              placeholder="Cari kode, nama, telepon..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="pl-8 pr-8"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput("")
                  setFilters((p) => ({ ...p, search: "", page: 1 }))
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 transition hover:text-gray-600"
                aria-label="Hapus pencarian"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <Select
            value={filters.status || "ALL"}
            onValueChange={(value) =>
              setFilters((p) => ({ ...p, status: value === "ALL" ? "" : value, page: 1 }))
            }
          >
            <SelectTrigger className="w-40"><SelectValue placeholder="Semua Status" /></SelectTrigger>
            <SelectContent>
              {STATUS_FILTER_LIST.map((status) => (
                <SelectItem key={status.value || "ALL"} value={status.value || "ALL"}>
                  {status.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <SortControl
            label="Tanggal dibuat"
            direction={filters.sortDir}
            ascLabel="Terlama"
            descLabel="Terbaru"
            onChange={(sortDir) =>
              setFilters((p) => ({ ...p, sortDir, page: 1 }))
            }
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t border-gray-100 pt-3 xl:border-l xl:border-t-0 xl:pl-4 xl:pt-0">

        </div>
      </div>

      {/* ── Content ────────────────────────────────────────────────────────── */}
      {loading ? (
        <div className="flex items-center justify-center py-24">
          <Loading />
        </div>
      ) : bookings.length === 0 ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex flex-col items-center justify-center py-20 text-center"
        >
          <div className="w-16 h-16 rounded-2xl bg-gray-100 flex items-center justify-center mb-4">
            <FileText className="w-7 h-7 text-gray-400" />
          </div>
          <p className="text-gray-700 font-medium">Tidak ada data booking</p>
          <p className="text-sm text-gray-400 mt-1">
            {filters.search || filters.status
              ? "Coba ubah filter atau kata kunci pencarian"
              : "Tambahkan booking baru dengan tombol di atas"}
          </p>
        </motion.div>
      ) : viewMode === "card" ? (
        // ── CARD VIEW ──────────────────────────────────────────────────────
        <motion.div
          layout
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
        >
          <AnimatePresence>
            {bookings.map((b) => (
              <BookingCard
                key={b.id}
                booking={b}
                onEdit={openEdit}
                onDelete={openDelete}
                onRefund={openRefund}
                onDetail={(b) => router.push(`/dasbor/pemesanan/${b.id}`)}
                onPdf={openPdf}
              />
            ))}
          </AnimatePresence>
        </motion.div>
      ) : (
        // ── TABLE VIEW ─────────────────────────────────────────────────────
        <div className="rounded-2xl border border-gray-200 bg-white overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50/70">
                  {[
                    "No",
                    "Kode Booking",
                    "Pemesan",
                    "Bus & Rute",
                    "Waktu Keberangkatan",
                    "Waktu Kedatangan",
                    "Penumpang / Harga",
                    "Total Pembayaran",
                    "Status",
                    "Dibuat / Diubah",
                    "Aksi",
                  ].map((h) => (
                    <th
                      key={h}
                      className="px-4 py-3 text-left text-[11px] font-semibold text-gray-500 uppercase tracking-wider whitespace-nowrap"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {bookings.map((b, i) => (
                  <motion.tr
                    key={b.id}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.03, duration: 0.2 }}
                    className="hover:bg-gray-50/60 transition-colors"
                  >
                    {/* No */}
                    <td className="px-4 py-3.5 text-center font-mono text-xs text-gray-400">
                      {(filters.page - 1) * filters.limit + i + 1}
                    </td>

                    {/* Kode */}
                    <td className="px-4 py-3.5">
                      <span className="font-mono font-bold text-gray-800 text-xs bg-gray-100 px-2 py-1 rounded-lg">
                        {b.bookingCode}
                      </span>
                    </td>

                    {/* Penumpang */}
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-gray-800 text-xs">{b.name}</p>
                      <p className="text-[11px] text-gray-400 flex items-center gap-1 mt-0.5">
                        <Phone className="w-2.5 h-2.5" />
                        {b.phoneNumber}
                      </p>
                    </td>

                    {/* Armada & Rute */}
                    <td className="px-4 py-3.5">
                      <p className="text-xs font-medium text-gray-700 flex items-center gap-1">
                        <Bus className="w-3 h-3 text-gray-400" />
                        {b.schedule.bus.name}
                      </p>
                      <p className="text-[11px] text-gray-400 flex items-center gap-1 mt-0.5">
                        <MapPin className="w-2.5 h-2.5" />
                        {b.schedule.departureCity.name}
                        <ArrowRight className="w-2.5 h-2.5" />
                        {b.schedule.arrivalCity.name}
                      </p>
                    </td>

                    {/* Keberangkatan */}
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <p className="text-xs text-gray-700 font-medium">
                        {fmt(b.schedule.departureTime)}
                      </p>
                      <p className="text-[11px] text-gray-400">
                        {fmtTime(b.schedule.departureTime)} WITA
                      </p>
                    </td>

                    {/* Kedatangan */}
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <p className="text-xs text-gray-700 font-medium">
                        {fmt(b.schedule.arrivalTime)}
                      </p>
                      <p className="text-[11px] text-gray-400">
                        {fmtTime(b.schedule.arrivalTime)} WITA
                      </p>
                    </td>

                    {/* Pax / Harga satuan */}
                    <td className="px-4 py-3.5">
                      <p className="text-xs font-medium text-gray-700">
                        {b.totalPeople} penumpang
                      </p>
                      <p className="text-[11px] text-gray-400">
                        {fmtCurrency(b.schedule.price)}
                      </p>
                    </td>

                    {/* Total */}
                    <td className="px-4 py-3.5">
                      <p className="text-xs font-bold text-gray-900">
                        {fmtCurrency(b.totalPrice)}
                      </p>
                      {b.paymentMethod && (
                        <p className="text-[11px] text-gray-400">{b.paymentMethod}</p>
                      )}
                    </td>

                    {/* Status */}
                    <td className="px-4 py-3.5">
                      <StatusBadge status={b.status} />
                    </td>

                    {/* Timestamp */}
                    <td className="px-4 py-3.5">
                      <TableTimestamp createdAt={b.createdAt} updatedAt={b.updatedAt} />
                    </td>

                    {/* Aksi */}
                    <td className="px-4 py-3.5 text-right">
                      <TableActionMenu
                        items={[
                          {
                            label: "Detail",
                            icon: Eye,
                            href: `/dasbor/pemesanan/${b.id}`,
                          },
                          ...(b.status === "PAID"
                            ? [{
                                label: "Lihat Tiket",
                                icon: FileDown,
                                onSelect: () => openPdf(b),
                              }]
                            : []),
                          ...(canRefund(b)
                            ? [{
                                label: refundActionLabel(b),
                                icon: RefreshCw,
                                onSelect: () => openRefund(b),
                                separatorBefore: true,
                              }]
                            : []),
                          ...(NEXT_STATUS_OPTIONS[b.status].length > 0
                            ? [{
                                label: "Ubah Status",
                                icon: Pencil,
                                onSelect: () => openEdit(b),
                              }]
                            : []),
                          ...(b.status === "WAITING"
                            ? [{
                                label: "Hapus Booking",
                                icon: Trash2,
                                onSelect: () => openDelete(b),
                                destructive: true,
                                separatorBefore: true,
                              }]
                            : []),
                        ]}
                      />                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── Pagination ─────────────────────────────────────────────────────── */}
      {totalPages > 1 && (
                <TablePagination
          currentPage={filters.page}
          totalPages={totalPages}
          limit={filters.limit}
          onPageChange={(p) => setFilters((prev) => ({ ...prev, page: p }))}
          onLimitChange={(limit) => setFilters((prev) => ({ ...prev, limit, page: 1 }))}
        />
      )}

      {/* ── Modal: Tambah Booking Manual ───────────────────────────────────── */}
      <Dialog
        open={modal === "add"}
        onClose={closeModal}
        maxWidth="2xl"
        title="Tambah Pesanan"
        subtitle="Pesanan langsung dikonfirmasi sebagai LUNAS dan tiket diterbitkan otomatis"
        busy={submitting}
        busyLabel="Membuat pesanan..."
      >
        <div className="space-y-4">
          {/* Schedule selector */}
          <Field label="Jadwal Keberangkatan" required>
            {loadingSchedules ? (
              <div className="flex items-center gap-2 text-sm text-gray-400 py-2.5">
                <Loader2 className="w-4 h-4 animate-spin" />
                Memuat jadwal...
              </div>
            ) : schedules.length === 0 ? (
              <div className="flex items-center gap-2 text-sm text-amber-600 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2.5">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                Tidak ada jadwal aktif yang tersedia.
              </div>
            ) : (
              <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                {schedules.map((schedule) => {
                  const active = addForm.scheduleId === schedule.id
                  return (
                    <button
                      key={schedule.id}
                      type="button"
                      onClick={() =>
                        setAddForm((current) => ({
                          ...current,
                          scheduleId: schedule.id,
                          totalPeople: 1,
                        }))
                      }
                      className={`w-full rounded-xl border p-3 text-left transition ${
                        active
                          ? "border-green-600 bg-green-50 ring-2 ring-green-600/10"
                          : "border-gray-200 bg-white hover:border-green-300 hover:bg-green-50/40"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold text-gray-900">{schedule.bus.name}</p>
                          <p className="mt-0.5 text-xs text-gray-600">
                            {schedule.departureCity.name} → {schedule.arrivalCity.name}
                          </p>
                        </div>
                        <span className="rounded-full bg-green-100 px-2 py-1 text-[10px] font-semibold text-green-800">
                          {schedule.seat_available} kursi
                        </span>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray-500">
                        <span>{fmt(schedule.departureTime)} · {fmtTime(schedule.departureTime)} WITA</span>
                        <span className="font-semibold text-green-700">{fmtCurrency(schedule.price)}/orang</span>
                      </div>
                    </button>
                  )
                })}
              </div>
            )}
          </Field>

          {/* Show selected schedule info */}
          {selectedSchedule && (
            <div className="rounded-xl bg-green-50 border border-green-200 px-3.5 py-3 text-xs space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-green-700 font-semibold flex items-center gap-1">
                  <Bus className="w-3.5 h-3.5" /> {selectedSchedule.bus.name}
                </span>
                <span className="text-green-600">{selectedSchedule.seat_available} kursi tersedia</span>
              </div>
              <div className="text-green-700">
                {selectedSchedule.departureCity.name} → {selectedSchedule.arrivalCity.name}
              </div>
              <div className="text-green-600">
                {fmt(selectedSchedule.departureTime)} · {fmtTime(selectedSchedule.departureTime)} WITA
              </div>
            </div>
          )}

          {selectedSchedule && (
            <SeatPicker
              seats={manualSeats}
              selected={manualSeatIds}
              onToggle={(seatId) =>
                setManualSeatIds((current) =>
                  current.includes(seatId)
                    ? current.filter((id) => id !== seatId)
                    : [...current, seatId]
                )
              }
            />
          )}

          <div className="space-y-3">
            <p className="text-xs font-semibold tracking-wider text-gray-700">
              Penumpang ({addPassengers.length})
            </p>
            {manualSeatIds.length === 0 && (
              <p className="rounded-xl border border-dashed border-gray-300 bg-gray-50 px-4 py-5 text-center text-xs text-gray-500">
                Pilih kursi terlebih dahulu untuk mengisi data penumpang.
              </p>
            )}
            {addPassengers.map((passenger, index) => {
              const seat = manualSeats.find(
                (item) => item.id === manualSeatIds[index]
              )
              return (
                <div key={index} className="rounded-xl border border-gray-200 p-3 space-y-2">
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
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <Input
                      type="text"
                      value={passenger.name}
                      onChange={(e) =>
                        setAddPassengers((current) =>
                          current.map((item, itemIndex) =>
                            itemIndex === index ? { ...item, name: e.target.value } : item
                          )
                        )
                      }
                      placeholder={`Nama penumpang ${index + 1}`}
                      className={INPUT}
                    />
                    <Input
                      type="tel"
                      value={passenger.phoneNumber}
                      onChange={(e) =>
                        setAddPassengers((current) =>
                          current.map((item, itemIndex) =>
                            itemIndex === index
                              ? { ...item, phoneNumber: e.target.value }
                              : item
                          )
                        )
                      }
                      placeholder="No. HP (opsional)"
                      className={INPUT}
                    />
                  </div>
                </div>
              )
            })}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Metode Pembayaran" required>
              <Select
                value={addForm.paymentMethod}
                onValueChange={(value) => setAddForm((p) => ({ ...p, paymentMethod: value }))}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PAYMENT_METHODS.map((method) => (
                    <SelectItem key={method} value={method}>{method}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Status Pembayaran" required>
              <Select
                value={addForm.paymentStatus}
                onValueChange={(value) => setAddForm((p) => ({ ...p, paymentStatus: value }))}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="WAITING">WAITING</SelectItem>
                  <SelectItem value="PENDING">PENDING</SelectItem>
                  <SelectItem value="PAID">PAID</SelectItem>
                </SelectContent>
              </Select>
            </Field>
          </div>

          <Field label="Catatan (opsional)">
            <Textarea
              id="add-notes"
              rows={2}
              value={addForm.notes}
              onChange={(e) => setAddForm((p) => ({ ...p, notes: e.target.value }))}
              placeholder="Catatan tambahan..."
              className={INPUT + " resize-none"}
            />
          </Field>

          {/* Price preview */}
          {previewTotal > 0 && (
            <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-gray-50 border border-gray-200">
              <span className="text-sm text-gray-500 flex items-center gap-1.5">
                <Banknote className="w-4 h-4 text-gray-400" />
                Total yang harus dibayar
              </span>
              <span className="text-base font-bold text-gray-900">{fmtCurrency(previewTotal)}</span>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-2 pt-1">
            <Btn variant="outline" onClick={closeModal} className="flex-1">
              Batal
            </Btn>
            <Btn
              id="btn-submit-add"
              variant="primary"
              onClick={handleAdd}
              loading={submitting}
              disabled={
                !addForm.scheduleId ||
                manualSeatIds.length < 1 ||
                addPassengers.length !== manualSeatIds.length ||
                addPassengers.some((passenger) => !passenger.name.trim()) ||
                !addPassengers[0]?.phoneNumber.trim()
              }
              className="flex-1"
            >
              Buat Pesanan
            </Btn>
          </div>
        </div>
      </Dialog>

      {/* ── Modal: Edit Status ─────────────────────────────────────────────── */}
      <Dialog
        open={modal === "edit"}
        onClose={closeModal}
        title="Ubah Status Booking"
        subtitle="Perubahan status memengaruhi tiket, kursi, dan alur pembayaran."
        busy={submitting}
        busyLabel="Menyimpan status..."
      >
        {selected && (
          <div className="space-y-4">
            {/* Current status */}
            <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-gray-50 border border-gray-100">
              <span className="text-xs text-gray-500 font-medium">Status saat ini</span>
              <StatusBadge status={selected.status} />
            </div>

            {canEdit ? (
              <>
                {/* Available transitions */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-gray-700">Ubah ke</p>
                  <div className="grid grid-cols-1 gap-2">
                    {nextOpts.map((s) => {
                      const m = STATUS_META[s]
                      return (
                        <button
                          key={s}
                          id={`btn-select-status-${s}`}
                          onClick={() => setEditStatus(s)}
                          className={`flex items-center gap-3 w-full text-left px-4 py-3 rounded-xl border-2 transition-all cursor-pointer ${
                            editStatus === s
                              ? "border-green-500 bg-green-50"
                              : "border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50"
                          }`}
                        >
                          <span className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${m.dot}`} />
                          <div className="flex-1">
                            <p className="text-sm font-semibold text-gray-800">{m.label}</p>
                            <p className="text-[11px] text-gray-400">
                              {s === "CONFIRMED"
                                ? "Kunci kursi · Status otomatis berlanjut ke Menunggu Pembayaran"
                                : s === "PAID"
                                ? "Validasi pembayaran · Tiket diterbitkan"
                                : s === "CANCELLED"
                                ? "Batalkan pesanan · Kursi dikembalikan jika sudah terkunci"
                                : ""}
                            </p>
                          </div>
                          <div
                            className={`w-4 h-4 rounded-full border-2 flex-shrink-0 ${
                              editStatus === s
                                ? "border-green-500 bg-green-500"
                                : "border-gray-300"
                            }`}
                          >
                            {editStatus === s && (
                              <div className="w-full h-full rounded-full bg-white scale-[0.4]" />
                            )}
                          </div>
                        </button>
                      )
                    })}
                  </div>
                </div>

                {editStatus === "PAID" && (
                  <div className="space-y-3 rounded-xl border border-gray-200 bg-gray-50/70 p-3.5">
                    <p className="text-xs font-semibold text-gray-700">
                      Data Konfirmasi Pembayaran
                    </p>
                    <Field label="Metode Pembayaran" required>
                      <select
                        id="edit-payment-method"
                        value={editPaymentMethod}
                        onChange={(e) => setEditPaymentMethod(e.target.value)}
                        className={INPUT}
                      >
                        {PAYMENT_METHODS.map((method) => (
                          <option key={method} value={method}>
                            {method}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Referensi Pembayaran (opsional)">
                      <input
                        id="edit-payment-ref"
                        type="text"
                        value={editPaymentRef}
                        onChange={(e) => setEditPaymentRef(e.target.value)}
                        placeholder="Contoh: no. referensi transfer / ID transaksi"
                        className={INPUT}
                      />
                    </Field>
                    <Field label="Catatan (opsional)">
                      <textarea
                        id="edit-payment-notes"
                        rows={2}
                        value={editNotes}
                        onChange={(e) => setEditNotes(e.target.value)}
                        placeholder="Catatan konfirmasi pembayaran..."
                        className={INPUT + " resize-none"}
                      />
                    </Field>
                  </div>
                )}

                {editStatus === "CANCELLED" && (
                  <div className="space-y-3 rounded-xl border border-red-200 bg-red-50/50 p-3.5">
                    <Field label="Kategori Alasan Pembatalan" required>
                      <select
                        id="edit-cancel-reason"
                        value={editReasonCode}
                        onChange={(e) => setEditReasonCode(e.target.value)}
                        className={INPUT + " cursor-pointer"}
                      >
                        <option value="">Pilih alasan</option>
                        {CANCELLED_REASONS.map((reason) => (
                          <option key={reason.code} value={reason.code}>
                            {reason.label}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field
                      label={
                        CANCELLED_REASONS.find(
                          (reason) => reason.code === editReasonCode
                        )?.requiresNote
                          ? "Catatan Alasan"
                          : "Catatan (opsional)"
                      }
                      required={Boolean(
                        CANCELLED_REASONS.find(
                          (reason) => reason.code === editReasonCode
                        )?.requiresNote
                      )}
                    >
                      <textarea
                        id="edit-cancel-notes"
                        rows={2}
                        value={editNotes}
                        onChange={(e) => setEditNotes(e.target.value)}
                        placeholder="Catatan pembatalan..."
                        className={INPUT + " resize-none"}
                      />
                    </Field>
                  </div>
                )}

                {/* Warning for CANCELLED */}
                {editStatus === "CANCELLED" && (
                  <div className="flex items-start gap-2.5 px-3.5 py-3 rounded-xl bg-red-50 border border-red-200">
                    <AlertTriangle className="w-4 h-4 text-red-500 mt-0.5 shrink-0" />
                    <p className="text-xs text-red-700">
                      Pembatalan tidak dapat dibatalkan. Jika pesanan sudah lunas, kursi akan dikembalikan ke jadwal.
                    </p>
                  </div>
                )}

                <div className="flex gap-2 pt-1">
                  <Btn variant="outline" onClick={closeModal} className="flex-1">
                    Batal
                  </Btn>
                  <Btn
                    id="btn-confirm-edit-status"
                    variant={editStatus === "CANCELLED" ? "danger" : "primary"}
                    onClick={handleEdit}
                    loading={submitting}
                    className="flex-1"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Konfirmasi
                  </Btn>
                </div>
              </>
            ) : (
              // Locked state
              <>
                <div className="flex flex-col items-center gap-3 py-4">
                  <div className="w-12 h-12 rounded-2xl bg-gray-100 flex items-center justify-center">
                    <Lock className="w-6 h-6 text-gray-400" />
                  </div>
                  <div className="text-center">
                    <p className="text-sm font-semibold text-gray-700">Status Tidak Dapat Diubah</p>
                    <p className="text-xs text-gray-400 mt-1">
                      Booking dengan status <strong>{STATUS_META[selected.status].label}</strong> sudah melewati tahap yang dapat dimodifikasi oleh operator.
                    </p>
                  </div>
                </div>
                <Btn variant="outline" onClick={closeModal} className="w-full">
                  Tutup
                </Btn>
              </>
            )}
          </div>
        )}
      </Dialog>

      {/* ── Modal: Ekspor CSV ───────────────────────────────────────────────── */}
      <Dialog
        open={modal === "export"}
        onClose={closeModal}
        title="Ekspor Laporan Booking"
        subtitle="Pilih rentang tanggal dan status booking yang ingin diekspor."
        maxWidth="lg"
        busy={exportDownloading}
        busyLabel="Menyiapkan laporan..."
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Rentang Tanggal Keberangkatan">
            <Popover>
              <PopoverTrigger asChild>
                <Btn variant="outline" className="w-full justify-start">
                  <Calendar className="w-3.5 h-3.5" />
                  {exportStart || exportEnd
                    ? `${exportStart || "Awal"} – ${exportEnd || "Akhir"}`
                    : "Semua tanggal"}
                </Btn>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-2" align="start">
                <CalendarPicker
                  mode="range"
                  selected={{
                    from: exportStart ? new Date(`${exportStart}T12:00:00+08:00`) : undefined,
                    to: exportEnd ? new Date(`${exportEnd}T12:00:00+08:00`) : undefined,
                  }}
                  onSelect={(range: DateRange | undefined) => {
                    setExportStart(range?.from ? dateKeyWITA(range.from) : "")
                    setExportEnd(range?.to ? dateKeyWITA(range.to) : "")
                  }}
                  numberOfMonths={1}
                />
                {(exportStart || exportEnd) && (
                  <Btn
                    variant="ghost"
                    size="sm"
                    className="mt-2 w-full"
                    onClick={() => {
                      setExportStart("")
                      setExportEnd("")
                    }}
                  >
                    Hapus rentang
                  </Btn>
                )}
              </PopoverContent>
            </Popover>
          </Field>

          <Field label="Status Booking" required>
            <Popover>
              <PopoverTrigger asChild>
                <Btn variant="outline" className="w-full justify-start">
                  {exportStatuses.length === 0
                    ? "Pilih status"
                    : exportStatuses.length === 1
                      ? STATUS_META[exportStatuses[0] as BookingStatus]?.label || exportStatuses[0]
                      : `${exportStatuses.length} terpilih`}
                </Btn>
              </PopoverTrigger>
              <PopoverContent className="w-64 p-2" align="start">
                <div className="mb-2 flex items-center justify-between gap-2 border-b border-gray-100 pb-2">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                    Pilih Status
                  </p>
                  <div className="flex items-center gap-1">
                    <Btn
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setExportStatuses(
                          STATUS_FILTER_LIST.filter((status) => status.value).map(
                            (status) => status.value
                          )
                        )
                      }
                    >
                      Semua
                    </Btn>
                    <Btn variant="ghost" size="sm" onClick={() => setExportStatuses([])}>
                      Bersihkan
                    </Btn>
                  </div>
                </div>
                <div className="max-h-64 space-y-2 overflow-y-auto p-1">
                  {STATUS_FILTER_LIST.filter((status) => status.value).map((status) => (
                    <div key={status.value} className="flex items-center gap-2">
                      <Checkbox
                        id={`export-status-${status.value}`}
                        checked={exportStatuses.includes(status.value)}
                        onCheckedChange={() =>
                          setExportStatuses((current) =>
                            current.includes(status.value)
                              ? current.filter((item) => item !== status.value)
                              : [...current, status.value]
                          )
                        }
                      />
                      <label htmlFor={`export-status-${status.value}`} className="cursor-pointer text-xs text-gray-700">
                        {status.label}
                      </label>
                    </div>
                  ))}
                </div>
              </PopoverContent>
            </Popover>
          </Field>
          </div>

          <div className="rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
              Preview Filter
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Badge variant="outline" className="border-gray-200 bg-white text-gray-600">
                {exportStart || exportEnd
                  ? `${exportStart || "Awal"} – ${exportEnd || "Akhir"}`
                  : "Semua tanggal"}
              </Badge>
              {exportStatuses.length > 0 ? (
                exportStatuses.map((status) => (
                  <Badge key={status} variant="outline" className="border-green-200 bg-green-50 text-green-700">
                    {STATUS_META[status as BookingStatus]?.label || status}
                  </Badge>
                ))
              ) : (
                <Badge variant="outline" className="border-red-200 bg-red-50 text-red-600">
                  Belum ada status dipilih
                </Badge>
              )}
            </div>
          </div>

          {exportError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              {exportError}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Btn variant="outline" onClick={closeModal}>Batal</Btn>
            <Btn
              id="btn-download-export"
              variant="primary"
              onClick={handleExportDownload}
              loading={exportDownloading}
              disabled={exportStatuses.length === 0}
            >
              <Download className="w-3.5 h-3.5" />
              Unduh Laporan
            </Btn>
          </div>
        </div>
      </Dialog>

      {/* ── Modal: Detail Booking ───────────────────────────────────────────── */}
      <Dialog
        open={modal === "detail"}
        onClose={closeModal}
        title="Detail Booking"
        subtitle="Ringkasan penumpang, tiket, pembayaran, dan riwayat booking."
        maxWidth="2xl"
        busy={detailLoading}
        busyLabel="Memuat detail booking..."
      >
        {detailLoading ? (
          <div className="flex justify-center py-16">
            <Loading />
          </div>
        ) : detailData ? (
          <div className="space-y-5">
            <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-lg font-bold text-gray-900">{detailData.bookingCode}</p>
                  <p className="mt-1 text-sm font-semibold text-gray-800">
                    {detailData.passengers?.[0]?.name || detailData.name}
                  </p>
                  <p className="text-xs text-gray-500">
                    {detailData.passengers?.[0]?.phoneNumber || detailData.phoneNumber || "-"}
                  </p>
                </div>
                <div className="text-right">
                  <StatusBadge status={detailData.status} />
                  <p className="mt-2 text-xs text-gray-500">
                    {detailData.totalPeople} penumpang · {fmtCurrency(detailData.totalPrice)}
                  </p>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-1 gap-2 border-t border-gray-200 pt-3 text-xs sm:grid-cols-2">
                <p><span className="text-gray-500">Rute:</span> {detailData.schedule?.departureCity?.name} → {detailData.schedule?.arrivalCity?.name}</p>
                <p><span className="text-gray-500">Armada:</span> {detailData.schedule?.bus?.name}</p>
                <p><span className="text-gray-500">Keberangkatan:</span> {detailData.schedule ? fmt(detailData.schedule.departureTime) + " " + fmtTime(detailData.schedule.departureTime) + " WITA" : "-"}</p>
                <p><span className="text-gray-500">Metode:</span> {detailData.paymentMethod || "-"}</p>
                <p>
                  <span className="text-gray-500">Alasan:</span>{" "}
                  {(() => {
                    const reason = bookingReason(detailData)
                    return reason.label
                      ? `${reason.label}${reason.note ? ` — ${reason.note}` : ""}`
                      : reason.note || "-"
                  })()}
                </p>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {(detailData.status === "PAID") ? (
                  <>
                    <Btn variant="outline" size="sm" onClick={() => window.open(`/api/bookings/${detailData.id}/pdf`, "_blank", "noopener,noreferrer")}>
                      <Eye className="w-3.5 h-3.5" />
                      Lihat PDF
                    </Btn>
                    <Btn variant="outline" size="sm" onClick={() => window.open(`/api/bookings/${detailData.id}/pdf?download=1`, "_blank", "noopener,noreferrer")}>
                      <FileDown className="w-3.5 h-3.5" />
                      Unduh PDF
                    </Btn>
                  </>
                ) : (
                  <span className="inline-flex items-center rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-[11px] font-medium text-gray-500">
                    PDF tersedia setelah pembayaran lunas.
                  </span>
                )}
                {detailData.status === "WAITING" && (
                  <Btn
                    variant="outline"
                    size="sm"
                    onClick={openReassignSeats}
                    loading={reassignLoading}
                  >
                    <Armchair className="w-3.5 h-3.5" />
                    Kelola Kursi
                  </Btn>
                )}

              </div>
            </div>

            <div>
              <h3 className="mb-2 text-sm font-semibold text-gray-900">Riwayat Status Booking</h3>
              <div className="max-h-52 overflow-y-auto rounded-xl border border-gray-200 bg-white p-3">
                <HistoryTimeline
                  items={(detailData.histories || []).map((history: any) => ({
                    id: history.id,
                    actionLabel: getHistoryActionLabel(history.action),
                    createdAtLabel: `${fmt(history.createdAt)} ${fmtTime(history.createdAt)} WITA`,
                    actorName: getActorName(history.actor, history.actorType),
                    actorTypeLabel: getActorTypeLabel(history.actorType),
                    actorTypeClassName: getActorTypeBadge(history.actorType),
                    actorRole: history.actor?.role?.code,
                    notes: history.notes,
                    badges: [{
                      label: STATUS_META[history.status as BookingStatus]?.label || history.status,
                      className: STATUS_META[history.status as BookingStatus]?.pill || "border-gray-200 bg-gray-50 text-gray-600",
                    }],
                    details: history.reasonCode
                      ? [{ label: "Alasan", value: history.reasonCode }]
                      : [],
                  }))}
                  emptyLabel="Belum ada riwayat."
                />
              </div>
            </div>

            <div>
              <h3 className="mb-2 text-sm font-semibold text-gray-900">
                Tiket ({detailData.tickets?.length || 0})
              </h3>
              <div className="space-y-2">
                {(detailData.tickets || []).map((ticket: any) => {
                  const isOpen = Boolean(openTicketHistory[ticket.id])
                  return (
                    <div key={ticket.id} className="rounded-xl border border-gray-200 bg-white p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div>
                          <p className="font-mono font-bold text-gray-900">{ticket.ticketCode}</p>
                          <p className="text-gray-500">
                            {ticket.passenger?.name || ticket.passengerName} · Kursi {ticket.seatName || `#${ticket.passengerIndex}`}
                          </p>
                          <p className="mt-0.5 text-[10px] text-gray-400">
                            Pembayaran: {ticket.paymentStatus} · Tiket: {ticket.status}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={`rounded-full px-2 py-1 text-[10px] font-semibold ${
                            ticket.paymentStatus === "PAID"
                              ? "bg-green-50 text-green-700"
                              : ticket.paymentStatus === "REFUNDED"
                              ? "bg-red-50 text-red-700"
                              : "bg-amber-50 text-amber-700"
                          }`}>
                            {ticket.paymentStatus}
                          </span>
                          <button
                            type="button"
                            onClick={() => setOpenTicketHistory((prev) => ({ ...prev, [ticket.id]: !prev[ticket.id] }))}
                            className="rounded-lg border border-gray-200 px-2 py-1 text-[11px] text-gray-600 hover:bg-gray-50"
                          >
                            Riwayat Tiket
                          </button>
                        </div>
                      </div>
                      {isOpen && (
                        <div className="mt-3 border-t border-gray-100 pt-3">
                          <HistoryTimeline
                            items={(ticket.histories || []).map((history: any) => ({
                              id: history.id,
                              actionLabel: getHistoryActionLabel(history.action),
                              createdAtLabel: `${fmt(history.createdAt)} ${fmtTime(history.createdAt)} WITA`,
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
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        ) : (
          <p className="py-8 text-center text-sm text-gray-500">Detail tidak tersedia.</p>
        )}
      </Dialog>

      <Dialog
        open={reassignOpen}
        onClose={() => setReassignOpen(false)}
        title="Kelola Kursi Booking"
        subtitle="Pilih kursi pengganti untuk booking ini."
        maxWidth="2xl"
        busy={reassignLoading}
        busyLabel="Menyimpan kursi..."
      >
        <div className="space-y-4">
          <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            Booking WAITING belum mengunci kursi. Pilih kursi pengganti jika kursi
            sebelumnya sudah diambil penumpang lain.
          </p>
          <SeatPicker
            seats={reassignSeats}
            selected={reassignSeatIds}
            onToggle={(seatId) =>
              setReassignSeatIds((current) =>
                current.includes(seatId)
                  ? current.filter((id) => id !== seatId)
                  : [...current, seatId]
              )
            }
            maxSelectable={detailData?.totalPeople}
          />
          <div className="flex justify-end gap-2">
            <Btn variant="outline" onClick={() => setReassignOpen(false)}>
              Batal
            </Btn>
            <Btn
              variant="primary"
              onClick={saveReassignedSeats}
              loading={reassignLoading}
              disabled={reassignSeatIds.length !== detailData?.totalPeople}
            >
              Simpan Kursi
            </Btn>
          </div>
        </div>
      </Dialog>

      {/* ── Modal: Refund Pemesanan ─────────────────────────────────────────── */}
      <Dialog
        open={modal === "refund"}
        onClose={closeModal}
        title="Refund Pemesanan"
        subtitle="Refund akan diproses untuk seluruh tiket pada booking ini."
        busy={refundSubmitting || refundLoading}
        busyLabel={refundLoading ? "Memuat data refund..." : "Memproses refund..."}
      >
        {selected && (
          <div className="space-y-4">
            <p className="rounded-xl border border-gray-200 bg-white px-3.5 py-3 text-xs leading-relaxed text-gray-600">
              Refund dianggap selesai saat diproses. Seluruh tiket akan dibatalkan,
              kursi dikembalikan, dan status booking menjadi refund.
            </p>

            <div className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-gray-500">Pemesan</span>
                <span className="font-semibold text-gray-800">{selected.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Total Refund</span>
                <span className="font-bold text-gray-900">{fmtCurrency(selected.totalPrice)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Metode</span>
                <span className="font-semibold text-gray-800">{selected.paymentMethod || "-"}</span>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-gray-700">Tiket yang Direfund</p>
              <p className="text-[11px] text-gray-500">
                Seluruh tiket pada booking ini akan direfund.
              </p>
              {refundTickets.length === 0 ? (
                <p className="text-xs text-gray-400">Memuat tiket...</p>
              ) : (
                refundTickets.map((ticket: any) => (
                  <div
                    key={ticket.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-gray-200 px-3 py-2 text-xs"
                  >
                    <span>
                      <span className="font-mono font-semibold text-gray-800">
                        {ticket.ticketCode}
                      </span>
                      <span className="ml-2 text-gray-500">
                        {ticket.passenger?.name || ticket.passengerName}
                      </span>
                    </span>
                    <span className="text-[10px] font-semibold text-gray-500">
                      {ticket.paymentStatus}
                    </span>
                  </div>
                ))
              )}
            </div>

            <Field label="Kategori Alasan Refund" required>
              <select
                id="refund-reason"
                value={refundReasonCode}
                onChange={(e) => setRefundReasonCode(e.target.value)}
                className={INPUT + " cursor-pointer"}
              >
                <option value="">Pilih alasan</option>
                {REFUND_REASONS.map((reason) => (
                  <option key={reason.code} value={reason.code}>
                    {reason.label}
                  </option>
                ))}
              </select>
            </Field>

            <Field
              label={
                REFUND_REASONS.find((reason) => reason.code === refundReasonCode)
                  ?.requiresNote
                  ? "Catatan Alasan"
                  : "Catatan (opsional)"
              }
              required={Boolean(
                REFUND_REASONS.find((reason) => reason.code === refundReasonCode)
                  ?.requiresNote
              )}
            >
              <textarea
                id="refund-note"
                rows={2}
                value={refundReasonNote}
                onChange={(e) => setRefundReasonNote(e.target.value)}
                placeholder="Alasan refund..."
                className={INPUT + " resize-none"}
              />
            </Field>

            <div className="flex flex-wrap gap-2 pt-1">
              <Btn variant="outline" onClick={closeModal} className="flex-1">
                Batal
              </Btn>
              <Btn
                id="btn-confirm-refund"
                variant="danger"
                onClick={handleRefund}
                loading={refundSubmitting}
                className="flex-1"
              >
                Refund
              </Btn>
            </div>
          </div>
        )}
      </Dialog>

      {/* ── Modal: Hapus Booking ────────────────────────────────────────────── */}
      <Dialog
        open={modal === "delete"}
        onClose={closeModal}
        title="Hapus Booking"
        subtitle="Tindakan permanen menghapus booking dan data terkait."
        busy={submitting}
        busyLabel="Menghapus booking..."
      >
        {selected && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 p-3.5 rounded-xl bg-red-50 border border-red-200">
              <AlertTriangle className="w-5 h-5 text-red-500 mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-red-800">Tindakan ini tidak dapat dibatalkan</p>
                <p className="text-xs text-red-600 mt-0.5">
                  Seluruh data booking <strong>{selected.bookingCode}</strong> atas nama{" "}
                  <strong>{selected.name}</strong> akan dihapus permanen dari sistem.
                </p>
              </div>
            </div>

            <div className="flex gap-2">
              <Btn variant="outline" onClick={closeModal} className="flex-1">
                Batal
              </Btn>
              <Btn
                id="btn-confirm-delete"
                variant="danger"
                onClick={handleDelete}
                loading={submitting}
                className="flex-1"
              >
                <Trash2 className="w-4 h-4" />
                Hapus Permanen
              </Btn>
            </div>
          </div>
        )}
      </Dialog>
    </section>
  )
}