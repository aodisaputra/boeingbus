'use client'

import Link from "next/link"
import { useEffect, useMemo, useState } from "react"
import type { DateRange } from "react-day-picker"
import {
  BadgePercent,
  CalendarDays,
  FileText,
  MoreHorizontal,
  Pencil,
  Plus,
  Filter,
  Trash2,
} from "lucide-react"
import { toast } from "sonner"
import api from "@/lib/axios"
import { useFetch } from "@/hooks/useFetch"
import {
  ConfirmDialog,
  DashboardPageHeader,
  Dialog,
  FilterDialog,
  Loading,
  TablePagination,
  RefreshButton,
  SearchBar,
  SortControl,
  ViewToggle,
} from "@/components"
import { Badge } from "@/components/shadcn/badge"
import { Button } from "@/components/shadcn/button"
import { Calendar } from "@/components/shadcn/calendar"
import { Checkbox } from "@/components/shadcn/checkbox"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/shadcn/dropdown-menu"
import { Input } from "@/components/shadcn/input"
import { Label } from "@/components/shadcn/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/shadcn/popover"
import { ScrollArea } from "@/components/shadcn/scroll-area"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shadcn/select"
import { Slider } from "@/components/shadcn/slider"
import SearchableSelect from "@/components/shadcn/searchable-select"
import DateTimePicker from "@/components/shadcn/date-time-picker"
import CurrencyInput from "@/components/shadcn/currency-input"
import { isPastBookingCutoff, startOfTomorrowWITA } from "@/lib/wita-date"
import {
  getClosedReasonLabel,
  getScheduleStatusMeta,
} from "@/lib/schedule-status"
import AnimatedTableRow from "@/components/custom/AnimatedTableRow"
import TableTimestamp from "@/components/dashboard/TableTimestamp"
import ScheduleDiscountDialog from "@/components/dashboard/ScheduleDiscountDialog"
import ScheduleDiscountBadge from "@/components/booking/ScheduleDiscountBadge"
import {
  SCHEDULE_WEEKDAYS,
  calculateDiscountPercent,
  getWitaWeekday,
  type ScheduleWeekdayDiscount,
} from "@/lib/schedule-discount-shared"

type City = { id: string; name: string }
type Bus = { id: string; name: string }
type Staff = { id: string; name: string; fullName?: string | null; email: string }

type Schedule = {
  id: string
  departureTime: string
  arrivalTime: string
  price: number
  basePrice: number
  discountPercent: number
  seat_available: number
  seat_total: number
  seat_sold: number
  booking_count: number
  departureCity: City
  arrivalCity: City
  bus: Bus
  isActive: boolean
  availabilityStatus: "OPEN" | "CLOSED"
  closedReason: string | null
  autoGenerate: boolean
  staff: { staff: Staff }[]
  bookings: any[]
  createdAt: string
  updatedAt: string
}

type ApiResponse<T> = {
  data: T
  total: number
  priceRange?: { min: number; max: number }
  statusOptions?: { availability: string[] }
}

type Filters = {
  page: number
  limit: number
  search: string
  departureCity: string
  arrivalCity: string
  busId: string
  staffId: string
  timeSlot: string
  minPrice: string
  maxPrice: string
  availabilityStatus: string
  dateFrom: string
  dateTo: string
  sortBy: string
  sortDir: "asc" | "desc"
}

const BLANK_FORM = {
  departureCityId: "",
  arrivalCityId: "",
  busId: "",
  departureTime: "",
  arrivalTime: "",
  basePrice: 0,
  autoGenerate: true,
  staffIds: [] as string[],
}

function isoDate(date?: Date) {
  if (!date) return ""
  return date.toISOString().slice(0, 10)
}

function fmtDateTime(value: string) {
  return new Date(value).toLocaleString('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Makassar',
  })
}

export default function SchedulesPage() {
  const [filters, setFilters] = useState<Filters>({
    page: 1,
    limit: 10,
    search: "",
    departureCity: "",
    arrivalCity: "",
    busId: "",
    staffId: "",
    timeSlot: "",
    minPrice: "",
    maxPrice: "",
    availabilityStatus: "",
    dateFrom: "",
    dateTo: "",
    sortBy: "departureTime",
    sortDir: "asc",
  })

  const { data, loading, refetch } = useFetch<ApiResponse<Schedule[]>>("/api/schedules", {
    ...filters,
    includeInactive: "1",
    order: "created",
  })
  const { data: cityRes } = useFetch<ApiResponse<City[]>>("/api/cities", { limit: 100 })
  const { data: busRes } = useFetch<ApiResponse<Bus[]>>("/api/buses", { limit: 100 })
  const { data: staffRes } = useFetch<{ data: Staff[] }>("/api/staff")
  const {
    data: discountRes,
    refetch: refetchDiscounts,
  } = useFetch<{ data: ScheduleWeekdayDiscount[] }>("/api/schedule-discounts")

  const schedules = data?.data ?? []
  const cities = cityRes?.data ?? []
  const buses = busRes?.data ?? []
  const staffList = staffRes?.data ?? []
  const discounts = discountRes?.data ?? []
  const availabilityStatusOptions = data?.statusOptions?.availability ?? []
  const totalPages = data ? Math.ceil(data.total / filters.limit) : 0
  const apiPriceRange = data?.priceRange ?? { min: 0, max: 1000000 }

  const [priceBounds, setPriceBounds] = useState<[number, number]>([0, 1000000])
  const [dateRange, setDateRange] = useState<DateRange | undefined>()
  const [viewMode, setViewMode] = useState<"table" | "card">("table")
  const [formOpen, setFormOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [selected, setSelected] = useState<Schedule | null>(null)
  const [form, setForm] = useState(BLANK_FORM)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [discountOpen, setDiscountOpen] = useState(false)
  const [filterOpen, setFilterOpen] = useState(false)
  const [draftFilters, setDraftFilters] = useState({
    departureCity: "",
    arrivalCity: "",
    busId: "",
    staffId: "",
    timeSlot: "",
    availabilityStatus: "",
  })
  const [draftDateRange, setDraftDateRange] = useState<DateRange | undefined>()
  const [draftPriceBounds, setDraftPriceBounds] = useState<[number, number]>([0, 1000000])

  useEffect(() => {
    if (!data?.priceRange) return
    setPriceBounds([data.priceRange.min, data.priceRange.max || data.priceRange.min + 1])
  }, [data?.priceRange?.min, data?.priceRange?.max])

  const isValid =
    form.departureCityId &&
    form.arrivalCityId &&
    form.busId &&
    form.departureTime &&
    form.arrivalTime &&
    new Date(form.departureTime) >= startOfTomorrowWITA() &&
    new Date(form.arrivalTime) > new Date(form.departureTime) &&
    Number(form.basePrice) > 0 &&
    form.staffIds.length > 0

  const previewWeekday = form.departureTime
    ? getWitaWeekday(form.departureTime)
    : null
  const previewDay = SCHEDULE_WEEKDAYS.find(
    (day) => day.dayOfWeek === previewWeekday
  )
  let previewDiscount = 0
  try {
    previewDiscount = form.departureTime
      ? calculateDiscountPercent({
          departureTime: form.departureTime,
          discounts,
        })
      : 0
  } catch {
    previewDiscount = 0
  }
  const previewPrice = Math.round(
    (Number(form.basePrice || 0) * (100 - previewDiscount)) / 100
  )

  function setFilter(patch: Partial<Filters>) {
    setFilters((current) => ({ ...current, ...patch, page: 1 }))
  }

  function openCreate() {
    setSelected(null)
    setForm(BLANK_FORM)
    setFormOpen(true)
  }

  function openEdit(schedule: Schedule) {
    if (schedule.booking_count > 0) {
      toast.error("Jadwal sudah memiliki booking dan tidak dapat diubah.")
      return
    }
    setSelected(schedule)
    setForm({
      departureCityId: schedule.departureCity.id,
      arrivalCityId: schedule.arrivalCity.id,
      busId: schedule.bus.id,
      departureTime: new Date(schedule.departureTime).toISOString().slice(0, 16),
      arrivalTime: new Date(schedule.arrivalTime).toISOString().slice(0, 16),
      basePrice: schedule.basePrice || schedule.price,
      autoGenerate: Boolean(schedule.autoGenerate),
      staffIds: (schedule.staff || []).map((item) => item.staff.id),
    })
    setFormOpen(true)
  }

  async function handleSubmit() {
    if (!isValid) {
      toast.error("Lengkapi data jadwal dengan benar.")
      return
    }
    setSaving(true)
    try {
      if (selected) {
        await api.put(`/api/schedules/${selected.id}`, form)
        toast.success("Jadwal berhasil diperbarui.")
      } else {
        await api.post("/api/schedules", form)
        toast.success("Jadwal berhasil dibuat.")
      }
      setFormOpen(false)
      refetch()
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Gagal menyimpan jadwal.")
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!selected) return
    setDeleting(true)
    try {
      await api.delete(`/api/schedules/${selected.id}`)
      toast.success("Jadwal berhasil dihapus.")
      setDeleteOpen(false)
      refetch()
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Gagal menghapus jadwal.")
    } finally {
      setDeleting(false)
    }
  }

  function toggleStaff(id: string) {
    setForm((current) => ({
      ...current,
      staffIds: current.staffIds.includes(id)
        ? current.staffIds.filter((item) => item !== id)
        : [...current.staffIds, id],
    }))
  }

  const activeFilterCount = useMemo(
    () =>
      [
        filters.departureCity,
        filters.arrivalCity,
        filters.busId,
        filters.staffId,
        filters.timeSlot,
        filters.minPrice,
        filters.maxPrice,
        filters.availabilityStatus,
        filters.dateFrom,
        filters.dateTo,
      ].filter(Boolean).length,
    [filters]
  )

  return (
    <section className="space-y-5">
      <DashboardPageHeader
        title="Daftar Jadwal"
        description="Kelola jadwal, kursi, armada, status, dan kernet."
        primaryActions={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Tambah Jadwal
          </Button>
        }
        filters={
          <>
            <SearchBar
              onSearch={(value) => setFilter({ search: value })}
              placeholder="Cari rute atau bus..."
              className="w-full min-w-[200px] max-w-xs"
            />
            <div className="flex shrink-0 items-center gap-2">
              <Button
                type="button"
                variant="outline"
                className="h-10 gap-2"
                onClick={() => {
                  setDraftFilters({
                    departureCity: filters.departureCity,
                    arrivalCity: filters.arrivalCity,
                    busId: filters.busId,
                    staffId: filters.staffId,
                    timeSlot: filters.timeSlot,
                    availabilityStatus: filters.availabilityStatus,
                  })
                  setDraftDateRange(dateRange)
                  setDraftPriceBounds(priceBounds)
                  setFilterOpen(true)
                }}
              >
                <Filter className="h-4 w-4" />
                Filter
                {activeFilterCount > 0 && <Badge variant="secondary">{activeFilterCount}</Badge>}
              </Button>
              <SortControl
                label="Tanggal & waktu"
                direction={filters.sortDir}
                ascLabel="Paling awal"
                descLabel="Paling akhir"
                onChange={(sortDir) =>
                  setFilters((current) => ({ ...current, sortDir, page: 1 }))
                }
              />
            </div>
          </>
        }
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              className="h-10 gap-2"
              onClick={() => setDiscountOpen(true)}
            >
              <BadgePercent className="h-4 w-4" />
              Template Diskon
            </Button>
            <ViewToggle view={viewMode} onChange={setViewMode} />
            <RefreshButton onClick={() => refetch()} loading={loading} />
          </>
        }
      />


      {loading ? (
        <Loading />
      ) : (
        <>
          {viewMode === "table" ? (
            <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white shadow-sm">
              <table className="min-w-[1180px] w-full text-sm">
                <thead className="border-b border-gray-200 bg-gray-50 text-left text-xs uppercase tracking-wider text-gray-500">
                  <tr>
                    <th className="w-12 px-4 py-3 text-center">No</th>
                    <th className="px-5 py-3">Rute</th>
                    <th className="px-5 py-3">Kernet</th>
                    <th className="px-5 py-3">Bus</th>
                    <th className="px-5 py-3">Keberangkatan / Kedatangan</th>
                    <th className="px-5 py-3">Harga Final</th>
                    <th className="px-5 py-3">Kursi</th>
                    <th className="px-5 py-3">Auto Generate</th>
                    <th className="px-5 py-3">Status Jadwal</th>
                    <th className="px-5 py-3">Dibuat / Diubah</th>
                    <th className="px-5 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {schedules.map((schedule, index) => (
                    <AnimatedTableRow key={schedule.id} index={index} className="hover:bg-green-50/30">
                      <td className="px-4 py-4 text-center font-mono text-xs text-gray-400">{(filters.page - 1) * filters.limit + index + 1}</td>
                      <td className="px-5 py-4 font-semibold text-gray-900">
                        {schedule.departureCity.name} → {schedule.arrivalCity.name}
                      </td>
                      <td className="px-5 py-4 align-top">
                        <div className="flex max-w-[220px] flex-wrap gap-1">
                          {(schedule.staff || []).length > 0 ? (
                            schedule.staff.map((item) => (
                              <Badge
                                key={item.staff.id}
                                variant="outline"
                                className="border-green-200 bg-green-50 text-green-700"
                              >
                                {item.staff.fullName || item.staff.name}
                              </Badge>
                            ))
                          ) : (
                            <Badge variant="outline" className="border-gray-200 bg-gray-50 text-gray-500">
                              Belum ada kernet
                            </Badge>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-4">{schedule.bus.name}</td>
                      <td className="px-5 py-4 text-xs">
                        <p className="font-medium text-gray-700">Berangkat: {fmtDateTime(schedule.departureTime)} WITA</p>
                        <p className="mt-0.5 text-gray-500">Kedatangan: {fmtDateTime(schedule.arrivalTime)} WITA</p>
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-semibold text-gray-900">
                          Rp {schedule.price.toLocaleString("id-ID")}
                        </p>
                        {schedule.discountPercent > 0 ? (
                          <div className="mt-0.5 flex items-center gap-1.5">
                            <span className="text-[11px] text-gray-400 line-through">
                              Rp {schedule.basePrice.toLocaleString("id-ID")}
                            </span>
                            <ScheduleDiscountBadge percent={schedule.discountPercent} />
                          </div>
                        ) : (
                          <p className="mt-0.5 text-[11px] text-gray-400">
                            Harga dasar
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-medium text-gray-900">{schedule.seat_total} total</p>
                        <p className="mt-0.5 text-xs text-green-700">{schedule.seat_sold} terjual</p>
                        <p className="mt-0.5 text-[11px] text-gray-500">{schedule.seat_available} tersedia</p>
                      </td>
                      <td className="px-5 py-4">
                        <Badge
                          variant="outline"
                          className={
                            schedule.autoGenerate
                              ? "border-green-200 bg-green-50 text-green-700"
                              : "border-gray-200 bg-gray-100 text-gray-500"
                          }
                        >
                          {schedule.autoGenerate ? "Aktif" : "Nonaktif"}
                        </Badge>
                      </td>
                      <td className="px-5 py-4">
                        <Badge variant="outline" className={getScheduleStatusMeta(schedule.availabilityStatus).className}>
                          {getScheduleStatusMeta(schedule.availabilityStatus).label}
                        </Badge>
                      </td>
                      <td className="px-5 py-4">
                        <TableTimestamp createdAt={schedule.createdAt} updatedAt={schedule.updatedAt} />
                      </td>
                      <td className="px-5 py-4 text-right">
                        <ScheduleActions
                          schedule={schedule}
                          locked={isPastBookingCutoff(schedule.departureTime)}
                          hasBooking={schedule.booking_count > 0}
                          onEdit={() => openEdit(schedule)}
                          onDelete={() => {
                            setSelected(schedule)
                            setDeleteOpen(true)
                          }}
                        />
                      </td>
                    </AnimatedTableRow>
                  ))}
                  {schedules.length === 0 && (
                    <tr>
                      <td colSpan={11} className="py-12 text-center text-sm text-gray-400">
                        Tidak ada jadwal sesuai filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {schedules.map((schedule) => (
                <div key={schedule.id} className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-gray-900">
                        {schedule.departureCity.name} → {schedule.arrivalCity.name}
                      </p>
                      <p className="text-xs text-gray-500">{schedule.bus.name}</p>
                    </div>
                    <ScheduleActions
                      schedule={schedule}
                      locked={isPastBookingCutoff(schedule.departureTime)}
                      hasBooking={schedule.booking_count > 0}
                      onEdit={() => openEdit(schedule)}
                      onDelete={() => {
                        setSelected(schedule)
                        setDeleteOpen(true)
                      }}
                    />
                  </div>
                  <p className="mt-3 text-xs font-medium text-gray-700">Berangkat: {fmtDateTime(schedule.departureTime)} WITA</p>
                  <p className="mt-0.5 text-xs text-gray-500">Kedatangan: {fmtDateTime(schedule.arrivalTime)} WITA</p>
                  <p className="mt-1 text-xs text-gray-500">
                    Rp {schedule.price.toLocaleString("id-ID")}
                    {schedule.discountPercent > 0
                      ? ` (dasar Rp ${schedule.basePrice.toLocaleString("id-ID")}, -${schedule.discountPercent}%)`
                      : ""}
                    {" · "}
                    {schedule.seat_total} kursi total · {schedule.seat_sold} terjual · {schedule.seat_available} tersedia
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <Badge variant="outline" className={getScheduleStatusMeta(schedule.availabilityStatus).className}>
                      Jadwal: {getScheduleStatusMeta(schedule.availabilityStatus).label}
                    </Badge>
                    <ScheduleDiscountBadge percent={schedule.discountPercent} />
                    <Badge
                      variant="outline"
                      className={
                        schedule.autoGenerate
                          ? "border-green-200 bg-green-50 text-green-700"
                          : "border-gray-200 bg-gray-100 text-gray-500"
                      }
                    >
                      Auto Generate: {schedule.autoGenerate ? "Aktif" : "Nonaktif"}
                    </Badge>
                    {(schedule.staff || []).map((item) => (
                      <Badge
                        key={item.staff.id}
                        variant="outline"
                        className="border-green-200 bg-green-50 text-green-700"
                      >
                        {item.staff.fullName || item.staff.name}
                      </Badge>
                    ))}
                  </div>
                  {schedule.closedReason && (
                    <p className="mt-1.5 text-[10px] font-medium text-gray-400">
                      {getClosedReasonLabel(schedule.closedReason)}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
                    <TablePagination
            currentPage={filters.page}
            totalPages={totalPages}
            limit={filters.limit}
            onPageChange={(page) => setFilters((current) => ({ ...current, page }))}
            onLimitChange={(limit) => setFilters((current) => ({ ...current, limit, page: 1 }))}
          />
        </>
      )}

      <FilterDialog
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        title="Filter Jadwal"
        activeCount={activeFilterCount}
        maxWidth="2xl"
        onReset={() => {
          setDraftFilters({
            departureCity: "",
            arrivalCity: "",
            busId: "",
            staffId: "",
            timeSlot: "",
            availabilityStatus: "",
          })
          setDraftDateRange(undefined)
          setDraftPriceBounds([apiPriceRange.min, apiPriceRange.max || apiPriceRange.min + 1])
        }}
        onApply={() => {
          setFilters((current) => ({
            ...current,
            ...draftFilters,
            dateFrom: isoDate(draftDateRange?.from),
            dateTo: isoDate(draftDateRange?.to),
            minPrice: String(draftPriceBounds[0]),
            maxPrice: String(draftPriceBounds[1]),
            page: 1,
          }))
          setDateRange(draftDateRange)
          setPriceBounds(draftPriceBounds)
          setFilterOpen(false)
        }}
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Kota Asal</Label>
            <SearchableSelect
              value={draftFilters.departureCity || "ALL"}
              options={[
                { value: "ALL", label: "Semua kota" },
                ...cities.map((city) => ({ value: city.id, label: city.name })),
              ]}
              onChange={(value) => setDraftFilters((prev) => ({ ...prev, departureCity: value === "ALL" ? "" : value }))}
              placeholder="Semua kota"
              searchPlaceholder="Cari kota..."
            />
          </div>
          <div className="space-y-1.5">
            <Label>Kota Tujuan</Label>
            <SearchableSelect
              value={draftFilters.arrivalCity || "ALL"}
              options={[
                { value: "ALL", label: "Semua kota" },
                ...cities.map((city) => ({ value: city.id, label: city.name })),
              ]}
              onChange={(value) => setDraftFilters((prev) => ({ ...prev, arrivalCity: value === "ALL" ? "" : value }))}
              placeholder="Semua kota"
              searchPlaceholder="Cari kota..."
            />
          </div>
          <div className="space-y-1.5">
            <Label>Bus</Label>
            <SearchableSelect
              value={draftFilters.busId || "ALL"}
              options={[
                { value: "ALL", label: "Semua bus" },
                ...buses.map((bus) => ({ value: bus.id, label: bus.name })),
              ]}
              onChange={(value) => setDraftFilters((prev) => ({ ...prev, busId: value === "ALL" ? "" : value }))}
              placeholder="Semua bus"
              searchPlaceholder="Cari bus..."
            />
          </div>
          <div className="space-y-1.5">
            <Label>Kernet</Label>
            <SearchableSelect
              value={draftFilters.staffId || "ALL"}
              options={[
                { value: "ALL", label: "Semua kernet" },
                ...staffList.map((staff) => ({
                  value: staff.id,
                  label: staff.fullName || staff.name,
                })),
              ]}
              onChange={(value) =>
                setDraftFilters((prev) => ({
                  ...prev,
                  staffId: value === "ALL" ? "" : value,
                }))
              }
              placeholder="Semua kernet"
              searchPlaceholder="Cari kernet..."
            />
          </div>
          <div className="space-y-1.5">
            <Label>Waktu</Label>
            <Select value={draftFilters.timeSlot || "ALL"} onValueChange={(value) => setDraftFilters((prev) => ({ ...prev, timeSlot: value === "ALL" ? "" : value }))}>
              <SelectTrigger><SelectValue placeholder="Semua waktu" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Waktu</SelectItem>
                <SelectItem value="pagi">Pagi</SelectItem>
                <SelectItem value="siang">Siang</SelectItem>
                <SelectItem value="sore">Sore</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Status Jadwal</Label>
            <Select value={draftFilters.availabilityStatus || "ALL"} onValueChange={(value) => setDraftFilters((prev) => ({ ...prev, availabilityStatus: value === "ALL" ? "" : value }))}>
              <SelectTrigger><SelectValue placeholder="Semua status jadwal" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Status Jadwal</SelectItem>
                {availabilityStatusOptions.map((value) => (
                  <SelectItem key={value} value={value}>{getScheduleStatusMeta(value).label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Rentang Tanggal</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button type="button" variant="outline" className="w-full justify-start">
                  <CalendarDays className="h-4 w-4" />
                  {draftDateRange?.from
                    ? `${draftDateRange.from.toLocaleDateString("id-ID")}${draftDateRange.to ? ` - ${draftDateRange.to.toLocaleDateString("id-ID")}` : ""}`
                    : "Pilih tanggal"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-2">
                <Calendar
                  mode="range"
                  selected={draftDateRange}
                  onSelect={setDraftDateRange}
                  numberOfMonths={1}
                />
              </PopoverContent>
            </Popover>
          </div>
        </div>
        <div className="space-y-3">
          <Label>Range Harga</Label>
          <div className="grid grid-cols-2 gap-2">
            <CurrencyInput
              value={draftPriceBounds[0]}
              onChange={(value) => setDraftPriceBounds((prev) => [value, prev[1]])}
              placeholder="Harga minimum"
              className="h-10 text-xs"
            />
            <CurrencyInput
              value={draftPriceBounds[1]}
              onChange={(value) => setDraftPriceBounds((prev) => [prev[0], value])}
              placeholder="Harga maksimum"
              className="h-10 text-xs"
            />
          </div>
          <Slider
            min={apiPriceRange.min}
            max={Math.max(apiPriceRange.max, apiPriceRange.min + 1)}
            step={Math.max(1000, Math.round((apiPriceRange.max - apiPriceRange.min) / 100) || 1000)}
            value={draftPriceBounds}
            onValueChange={(value) => setDraftPriceBounds([value[0], value[1]])}
          />
          <div className="flex items-center justify-between text-[11px] font-medium text-gray-500">
            <span>Rp {draftPriceBounds[0].toLocaleString("id-ID")}</span>
            <span>Rp {draftPriceBounds[1].toLocaleString("id-ID")}</span>
          </div>
        </div>
      </FilterDialog>

      <ScheduleDiscountDialog
        open={discountOpen}
        onClose={() => setDiscountOpen(false)}
        discounts={discounts}
        onSaved={refetchDiscounts}
      />

      <Dialog open={formOpen} onClose={() => setFormOpen(false)} title={selected ? "Edit Jadwal" : "Tambah Jadwal"} subtitle="Atur rute, bus, waktu, harga, dan kernet." maxWidth="2xl" busy={saving} busyLabel="Menyimpan jadwal...">
        <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Unit Bus</Label>
                <Select value={form.busId || "NONE"} onValueChange={(value) => setForm((current) => ({ ...current, busId: value === "NONE" ? "" : value }))}>
                  <SelectTrigger><SelectValue placeholder="Pilih bus" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NONE">Pilih Bus</SelectItem>
                    {buses.map((bus) => <SelectItem key={bus.id} value={bus.id}>{bus.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Harga Dasar Tiket</Label>
                <CurrencyInput
                  value={form.basePrice}
                  onChange={(basePrice) =>
                    setForm((current) => ({ ...current, basePrice }))
                  }
                />
                <div className="rounded-lg border border-green-100 bg-green-50/70 px-2.5 py-2 text-[11px] text-green-800">
                  {previewDay ? (
                    <p>
                      {previewDay.label}: diskon {previewDiscount}% · final Rp{" "}
                      {previewPrice.toLocaleString("id-ID")}
                    </p>
                  ) : (
                    <p>Pilih waktu keberangkatan untuk melihat harga final.</p>
                  )}
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Kota Keberangkatan</Label>
                <Select value={form.departureCityId || "NONE"} onValueChange={(value) => setForm((current) => ({ ...current, departureCityId: value === "NONE" ? "" : value }))}>
                  <SelectTrigger><SelectValue placeholder="Pilih kota" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NONE">Pilih Kota</SelectItem>
                    {cities.map((city) => <SelectItem key={city.id} value={city.id}>{city.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Kota Tujuan</Label>
                <Select value={form.arrivalCityId || "NONE"} onValueChange={(value) => setForm((current) => ({ ...current, arrivalCityId: value === "NONE" ? "" : value }))}>
                  <SelectTrigger><SelectValue placeholder="Pilih kota" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NONE">Pilih Kota</SelectItem>
                    {cities.map((city) => <SelectItem key={city.id} value={city.id}>{city.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Waktu Keberangkatan</Label>
                <DateTimePicker value={form.departureTime} onChange={(departureTime) => setForm((current) => ({ ...current, departureTime }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Waktu Kedatangan</Label>
                <DateTimePicker value={form.arrivalTime} onChange={(arrivalTime) => setForm((current) => ({ ...current, arrivalTime }))} />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Kernet</Label>
              <ScrollArea className="max-h-36 rounded-xl border border-gray-200 p-3">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {staffList.map((staff) => (
                    <label key={staff.id} className="flex items-center gap-2 text-xs text-gray-600">
                      <Checkbox checked={form.staffIds.includes(staff.id)} onCheckedChange={() => toggleStaff(staff.id)} />
                      {staff.fullName || staff.name}
                    </label>
                  ))}
                </div>
              </ScrollArea>
            </div>
            <label
              className={`flex items-start gap-3 rounded-xl border p-3 ${
                form.autoGenerate
                  ? "border-green-200 bg-green-50/60"
                  : "border-gray-200 bg-gray-50"
              }`}
            >
              <Checkbox checked={form.autoGenerate} disabled />
              <span
                className={`text-xs ${
                  form.autoGenerate ? "text-green-900" : "text-gray-600"
                }`}
              >
                <span className="block font-semibold">
                  Auto Generate: {form.autoGenerate ? "Aktif" : "Nonaktif"}
                </span>
                <span
                  className={`mt-0.5 block text-[11px] ${
                    form.autoGenerate ? "text-green-700" : "text-gray-500"
                  }`}
                >
                  {form.autoGenerate
                    ? "Jadwal ini dipakai sebagai sumber pembuatan jadwal berikutnya, lalu otomatis nonaktif setelah berhasil dipakai cron."
                    : "Jadwal ini tidak dipakai sebagai sumber pembuatan jadwal berikutnya."}
                </span>
              </span>
            </label>
            <div className="flex justify-end gap-2 pt-1">
              <Button variant="outline" onClick={() => setFormOpen(false)}>Batal</Button>
              <Button onClick={handleSubmit} disabled={!isValid} loading={saving}>{selected ? "Simpan" : "Tambah Jadwal"}</Button>
            </div>
          </div>
      </Dialog>

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        title="Hapus Jadwal"
        description={<>Hapus jadwal {selected?.departureCity.name} → {selected?.arrivalCity.name}? Jadwal dengan booking tidak dapat dihapus.</>}
        busy={deleting}
        busyLabel="Menghapus jadwal..."
      />

    </section>
  )
}

function ScheduleActions({
  schedule,
  locked,
  hasBooking,
  onEdit,
  onDelete,
}: {
  schedule: Schedule
  locked?: boolean
  hasBooking?: boolean
  onEdit: () => void
  onDelete: () => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="icon" aria-label="Aksi jadwal">
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem asChild>
          <Link href={`/dasbor/jadwal/${schedule.id}`}>
            <FileText className="h-3.5 w-3.5" />
            Detail
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={onEdit} disabled={locked || hasBooking}>
          <Pencil className="h-3.5 w-3.5" />
          Edit
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="text-red-600 focus:bg-red-50"
          onClick={onDelete}
          disabled={locked}
        >
          <Trash2 className="h-3.5 w-3.5" />
          Hapus
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
