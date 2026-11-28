'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  ArrowRight,
  ArrowRightLeft,
  Bus as BusIcon,
  Calendar,
  Filter,
  Info,
  MapPin,
  RotateCcw,
  Search,
  UserRound,
} from 'lucide-react'
import { Dialog, Footer, Loading, Navbar, Pagination, SortControl } from '@/components'
import { useFetch } from '@/hooks/useFetch'
import { dateKeyWITA, tomorrowWITA } from '@/lib/wita-date'
import { useMinBookingDate } from '@/hooks/useWitaDate'
import { Button } from '@/components/shadcn/button'
import { Calendar as CalendarPicker } from '@/components/shadcn/calendar'
import { Checkbox } from '@/components/shadcn/checkbox'
import { Input } from '@/components/shadcn/input'
import { Label } from '@/components/shadcn/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/shadcn/popover'
import SearchableSelect from '@/components/shadcn/searchable-select'
import { Slider } from '@/components/shadcn/slider'
import ScheduleFilterPanel from '@/components/booking/ScheduleFilterPanel'
import ScheduleDiscountBadge from '@/components/booking/ScheduleDiscountBadge'

interface BusFacility {
  id: string
  name: string
}

interface Schedule {
  id: string
  departureTime: string
  arrivalTime: string
  price: number
  basePrice: number
  discountPercent: number
  seat_available: number
  isActive: boolean
  bus: {
    id: string
    name: string
    seat_capacity: number
    facilities: BusFacility[]
  }
  departureCity: { id: string; name: string }
  arrivalCity: { id: string; name: string }
}

interface City {
  id: string
  name: string
}

interface ApiResponse<T> {
  data: T
  total: number
}

const PAGE_SIZE = 8

function formatDate(dateString: string | undefined) {
  if (!dateString) return 'Tanggal belum dipilih'
  return new Date(`${dateString}T12:00:00+08:00`).toLocaleDateString('id-ID', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Makassar',
  })
}

function formatTime(dateString: string) {
  try {
    return new Date(dateString).toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'Asia/Makassar',
    })
  } catch {
    return '--:--'
  }
}

function formatDay(dateString: string) {
  try {
    return new Date(dateString).toLocaleDateString('id-ID', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      timeZone: 'Asia/Makassar',
    })
  } catch {
    return '-'
  }
}

function durationLabel(start: string, end: string) {
  const diff = new Date(end).getTime() - new Date(start).getTime()
  if (!Number.isFinite(diff) || diff <= 0) return '-'
  const hours = Math.floor(diff / (1000 * 60 * 60))
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))
  return `${hours}j ${minutes}m`
}

function timeWindow(dateString: string): 'morning' | 'afternoon' | 'evening' {
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      hour12: false,
      timeZone: 'Asia/Makassar',
    }).format(new Date(dateString))
  )
  if (hour < 12) return 'morning'
  if (hour < 16) return 'afternoon'
  return 'evening'
}

export default function SchedulesPage() {
  const router = useRouter()
  const searchParams = useSearchParams()

  const appliedFrom = searchParams.get('from') || ''
  const appliedTo = searchParams.get('to') || ''
  const appliedDate = searchParams.get('date') || ''

  const [fromCity, setFromCity] = useState(appliedFrom)
  const [toCity, setToCity] = useState(appliedTo)
  const [date, setDate] = useState(appliedDate)
  const [searchError, setSearchError] = useState('')
  const [dateOpen, setDateOpen] = useState(false)
  const [filterOpen, setFilterOpen] = useState(false)
  const minDate = useMinBookingDate()

  const [priceMin, setPriceMin] = useState(0)
  const [priceMax, setPriceMax] = useState<number | null>(null)
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')
  const [selectedFacilities, setSelectedFacilities] = useState<string[]>([])
  const [selectedTime, setSelectedTime] = useState('all')
  const [page, setPage] = useState(1)

  useEffect(() => {
    setFromCity(appliedFrom)
    setToCity(appliedTo)
    setDate(appliedDate)
    setPage(1)
    setPriceMin(0)
    setPriceMax(null)
    setSelectedFacilities([])
    setSelectedTime('all')
  }, [appliedFrom, appliedTo, appliedDate])

  const { data: cityRes } = useFetch<ApiResponse<City[]>>('/api/cities')
  const { data, loading, error } = useFetch<ApiResponse<Schedule[]>>('/api/schedules', {
    limit: 100,
    departureCity: appliedFrom || undefined,
    arrivalCity: appliedTo || undefined,
    date: appliedDate || undefined,
  })

  const cities = cityRes?.data ?? []
  const schedules = data?.data ?? []

  const maxPrice = useMemo(
    () => Math.max(100000, ...schedules.map((schedule) => schedule.price)),
    [schedules]
  )
  const effectivePriceMax = priceMax ?? maxPrice

  const allFacilities = useMemo(() => {
    const set = new Set<string>()
    schedules.forEach((schedule) =>
      schedule.bus?.facilities?.forEach((facility) => {
        if (facility?.name) set.add(facility.name)
      })
    )
    return Array.from(set).sort()
  }, [schedules])

  const filteredSchedules = useMemo(() => {
    const result = schedules.filter((schedule) => {
      if (schedule.price < priceMin) return false
      if (schedule.price > effectivePriceMax) return false
      if (selectedTime !== 'all' && timeWindow(schedule.departureTime) !== selectedTime) {
        return false
      }
      return selectedFacilities.every((facility) =>
        schedule.bus?.facilities?.some((item) => item.name === facility)
      )
    })

    const direction = sortDir === 'asc' ? 1 : -1
    result.sort(
      (a, b) =>
        (new Date(a.departureTime).getTime() - new Date(b.departureTime).getTime()) *
        direction
    )

    return result
  }, [schedules, priceMin, effectivePriceMax, selectedTime, selectedFacilities, sortDir])

  const totalPages = Math.max(1, Math.ceil(filteredSchedules.length / PAGE_SIZE))
  const paginatedSchedules = filteredSchedules.slice(
    (page - 1) * PAGE_SIZE,
    page * PAGE_SIZE
  )

  const routeSummary = useMemo(() => {
    const first = schedules[0]
    const fromName = first?.departureCity?.name || cities.find((city) => city.id === appliedFrom)?.name
    const toName = first?.arrivalCity?.name || cities.find((city) => city.id === appliedTo)?.name
    return {
      from: fromName || 'Semua kota',
      to: toName || 'Semua kota',
    }
  }, [schedules, cities, appliedFrom, appliedTo])

  const hasActiveFilters =
    priceMin > 0 ||
    priceMax !== null ||
    sortDir !== 'asc' ||
    selectedFacilities.length > 0 ||
    selectedTime !== 'all'

  const activeFilterCount =
    Number(priceMin > 0) +
    Number(priceMax !== null) +
    Number(selectedFacilities.length > 0) +
    Number(selectedTime !== 'all')

  function handleSearch(event: React.FormEvent) {
    event.preventDefault()
    setSearchError('')

    if ((fromCity && !toCity) || (!fromCity && toCity)) {
      setSearchError('Lengkapi kota asal dan kota tujuan, atau kosongkan keduanya.')
      return
    }

    if (fromCity && toCity && fromCity === toCity) {
      setSearchError('Kota asal dan tujuan tidak boleh sama.')
      return
    }

    if (date && date < tomorrowWITA()) {
      setSearchError(
        'Pemesanan untuk hari ini sudah ditutup. Silakan pilih tanggal mulai besok.'
      )
      return
    }

    const params = new URLSearchParams()
    if (fromCity) params.set('from', fromCity)
    if (toCity) params.set('to', toCity)
    if (date) params.set('date', date)
    router.push(`/jadwal${params.toString() ? `?${params.toString()}` : ''}`)
  }

  function resetFilters() {
    setPriceMin(0)
    setPriceMax(null)
    setSortDir('asc')
    setSelectedFacilities([])
    setSelectedTime('all')
    setPage(1)
  }

  function resetSearch() {
    setFromCity('')
    setToCity('')
    setDate('')
    setSearchError('')
    router.push('/jadwal')
  }

  function toggleFacility(facility: string) {
    setSelectedFacilities((previous) =>
      previous.includes(facility)
        ? previous.filter((item) => item !== facility)
        : [...previous, facility]
    )
    setPage(1)
  }

  return (
    <div className="min-h-screen bg-gray-50/60">
      <Navbar />

      <main>
        <section className="border-b border-gray-100 bg-white">
          <div className="mx-auto max-w-7xl px-4 py-8 md:px-6">
            <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-green-700">
                  Jadwal Keberangkatan
                </p>
                <h1 className="mt-1 text-2xl font-semibold tracking-tight text-black md:text-3xl">
                  {routeSummary.from} <span className="text-green-600">→</span> {routeSummary.to}
                </h1>
                <p className="mt-1 text-sm text-gray-500">
                  {appliedDate ? formatDate(appliedDate) : 'Semua tanggal keberangkatan'} · Waktu WITA
                </p>
              </div>
              <div className="flex flex-wrap gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-gray-50 px-3 py-1.5 text-gray-600">
                  <Calendar className="h-3.5 w-3.5" />
                  {appliedDate || 'Semua tanggal'}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-gray-50 px-3 py-1.5 text-gray-600">
                  <BusIcon className="h-3.5 w-3.5" />
                  {filteredSchedules.length} jadwal
                </span>
              </div>
            </div>

            <form
              onSubmit={handleSearch}
              className="mt-6 grid grid-cols-1 gap-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm md:grid-cols-[1fr_1fr_0.9fr_auto]"
            >
              <div className="space-y-1.5">
                <Label className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                  <MapPin className="h-3.5 w-3.5 text-green-700" />
                  Kota Asal
                </Label>
                <SearchableSelect
                  value={fromCity || "ALL"}
                  options={[
                    { value: "ALL", label: "Semua kota" },
                    ...cities.map((city) => ({ value: city.id, label: city.name })),
                  ]}
                  onChange={(value) => setFromCity(value === "ALL" ? "" : value)}
                  placeholder="Semua kota"
                  searchPlaceholder="Cari kota asal..."
                  className="h-11 rounded-xl"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                  <ArrowRightLeft className="h-3.5 w-3.5 text-green-700" />
                  Kota Tujuan
                </Label>
                <SearchableSelect
                  value={toCity || "ALL"}
                  options={[
                    { value: "ALL", label: "Semua kota" },
                    ...cities.map((city) => ({ value: city.id, label: city.name })),
                  ]}
                  onChange={(value) => setToCity(value === "ALL" ? "" : value)}
                  placeholder="Semua kota"
                  searchPlaceholder="Cari kota tujuan..."
                  className="h-11 rounded-xl"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                  <Calendar className="h-3.5 w-3.5 text-green-700" />
                  Tanggal
                </Label>
                <Popover open={dateOpen} onOpenChange={setDateOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      className="h-11 w-full justify-start rounded-xl px-3.5 font-normal"
                    >
                      <Calendar className="h-4 w-4 text-green-700" />
                      {date
                        ? new Date(`${date}T12:00:00+08:00`).toLocaleDateString("id-ID", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })
                        : "Semua tanggal"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-2" align="start">
                    <CalendarPicker
                      mode="single"
                      selected={date ? new Date(`${date}T12:00:00+08:00`) : undefined}
                      onSelect={(value) => {
                        setDate(value ? dateKeyWITA(value) : "")
                        setDateOpen(false)
                      }}
                      disabled={minDate ? { before: minDate } : undefined}
                    />
                    {date && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="mt-2 w-full"
                        onClick={() => {
                          setDate("")
                          setDateOpen(false)
                        }}
                      >
                        Hapus tanggal
                      </Button>
                    )}
                  </PopoverContent>
                </Popover>
              </div>

              <div className="flex items-end gap-2">
                <Button type="submit" className="h-11 flex-1 px-5">
                  <Search className="h-4 w-4" />
                  Cari
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={resetSearch}
                  className="h-11 w-11"
                  aria-label="Reset pencarian"
                >
                  <RotateCcw className="h-4 w-4" />
                </Button>
              </div>
            </form>

            {searchError && (
              <p className="mt-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {searchError}
              </p>
            )}
          </div>
        </section>

        <div className="mx-auto max-w-7xl px-4 py-8 md:px-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
            <aside className="lg:sticky lg:top-24 lg:self-start">
              <div className="hidden"><ScheduleFilterPanel
                priceMin={priceMin}
                effectivePriceMax={effectivePriceMax}
                maxPrice={maxPrice}
                onPriceMinChange={(value) => {
                  setPriceMin(value)
                  setPage(1)
                }}
                onPriceMaxChange={(value) => {
                  setPriceMax(value > 0 ? value : null)
                  setPage(1)
                }}
                selectedTime={selectedTime}
                onTimeChange={(value) => {
                  setSelectedTime(value)
                  setPage(1)
                }}
                facilities={allFacilities}
                selectedFacilities={selectedFacilities}
                onToggleFacility={toggleFacility}
                activeCount={activeFilterCount}
                onReset={resetFilters}
                idPrefix="desktop"
              />
              </div>

              <div className="mt-4 rounded-2xl border border-green-200 bg-green-50 p-4">
                <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-lg bg-white text-green-700 shadow-sm">
                  <Info className="h-4 w-4" />
                </div>
                <p className="text-xs font-semibold text-green-900">Tips memesan</p>
                <p className="mt-1 text-[11px] leading-relaxed text-green-800/80">
                  Pesan maksimal H-1 pukul 23.59 WITA. Kursi dikunci setelah
                  konfirmasi atau pembayaran.
                </p>
              </div>
            </aside>

            <section>
              <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-gray-500">
                  <Filter className="h-3.5 w-3.5 text-green-700" />
                  <span>{filteredSchedules.length} jadwal ditemukan</span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setFilterOpen(true)}
                  >
                    <Filter className="h-3.5 w-3.5" />
                    Filter{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
                  </Button>
                  {hasActiveFilters && (
                    <span className="rounded-full bg-green-50 px-2 py-0.5 font-semibold text-green-700">
                      Filter aktif
                    </span>
                  )}
                </div>
                <SortControl
                  label="Tanggal & waktu"
                  direction={sortDir}
                  ascLabel="Paling awal"
                  descLabel="Paling akhir"
                  onChange={(direction) => {
                    setSortDir(direction)
                    setPage(1)
                  }}
                />
              </div>

              {loading ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((item) => (
                    <div key={item} className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
                      <div className="animate-pulse space-y-3">
                        <div className="h-3 w-24 rounded bg-gray-200" />
                        <div className="h-6 w-2/3 rounded bg-gray-200" />
                        <div className="h-16 rounded-xl bg-gray-100" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : error ? (
                <div className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center">
                  <p className="text-sm font-semibold text-red-800">Gagal memuat jadwal</p>
                  <p className="mt-1 text-xs text-red-700">{error}</p>
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    onClick={resetSearch}
                    className="mt-4"
                  >
                    Muat ulang pencarian
                  </Button>
                </div>
              ) : paginatedSchedules.length === 0 ? (
                <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center shadow-sm">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gray-100 text-gray-400">
                    <BusIcon className="h-6 w-6" />
                  </div>
                  <h3 className="mt-4 text-sm font-semibold text-gray-900">
                    Tidak ada jadwal yang cocok
                  </h3>
                  <p className="mt-1 text-xs text-gray-500">
                    Coba ubah tanggal, rute, atau reset filter.
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      resetFilters()
                      resetSearch()
                    }}
                    className="mt-4"
                  >
                    Reset pencarian
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  {paginatedSchedules.map((schedule) => {
                    const seats = schedule.seat_available ?? 0
                    return (
                      <Link
                        key={schedule.id}
                        href={`/jadwal/${schedule.id}`}
                        className="group block overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-green-300 hover:shadow-md"
                      >
                        <div className="p-5">
                          <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <h2 className="text-xl font-semibold tracking-tight text-gray-900">
                                  {schedule.bus?.name || 'Armada BoeingBus'}
                                </h2>
                                <span
                                  className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                                    seats <= 5
                                      ? 'bg-red-50 text-red-700'
                                      : 'bg-green-50 text-green-700'
                                  }`}
                                >
                                  {seats <= 5 ? `Hampir habis · ${seats} kursi` : `${seats} kursi tersedia`}
                                </span>
                              </div>

                              <div className="mt-4 flex items-center gap-3 sm:gap-5">
                                <div>
                                  <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                                    {formatDay(schedule.departureTime)}
                                  </p>
                                  <p className="text-2xl font-semibold text-gray-900">
                                    {formatTime(schedule.departureTime)}
                                  </p>
                                  <p className="text-xs font-medium text-gray-500">
                                    {schedule.departureCity?.name}
                                  </p>
                                </div>

                                <div className="flex-1 px-2">
                                  <p className="mb-1 text-center text-[10px] font-medium text-gray-400">
                                    {durationLabel(schedule.departureTime, schedule.arrivalTime)}
                                  </p>
                                  <div className="relative h-px bg-gray-200">
                                    <span className="absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-green-600" />
                                  </div>
                                  <p className="mt-1 text-center text-[10px] uppercase tracking-wider text-gray-400">
                                    WITA
                                  </p>
                                </div>

                                <div className="text-right">
                                  <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                                    {formatDay(schedule.arrivalTime)}
                                  </p>
                                  <p className="text-2xl font-semibold text-gray-900">
                                    {formatTime(schedule.arrivalTime)}
                                  </p>
                                  <p className="text-xs font-medium text-gray-500">
                                    {schedule.arrivalCity?.name}
                                  </p>
                                </div>
                              </div>

                              <div className="mt-4 flex flex-wrap gap-1.5">
                                {schedule.bus?.facilities?.slice(0, 6).map((facility) => (
                                  <span
                                    key={facility.id}
                                    className="rounded-md border border-gray-200 bg-gray-50 px-2 py-1 text-[10px] font-medium text-gray-600"
                                  >
                                    {facility.name}
                                  </span>
                                ))}
                              </div>
                            </div>

                            <div className="flex items-center justify-between gap-4 border-t border-gray-100 pt-4 md:w-48 md:flex-col md:items-end md:border-l md:border-t-0 md:pl-5 md:pt-0">
                              <div className="text-left md:text-right">
                                <p className="text-[10px] uppercase tracking-wider text-gray-400">
                                  Harga mulai
                                </p>
                                <p className="text-xl font-semibold text-black">
                                  Rp {schedule.price.toLocaleString('id-ID')}
                                </p>
                                {schedule.discountPercent > 0 ? (
                                  <p className="text-[11px] text-gray-400">
                                    <span className="line-through">
                                      Rp {schedule.basePrice.toLocaleString('id-ID')}
                                    </span>{" "}
                                    <ScheduleDiscountBadge percent={schedule.discountPercent} />
                                  </p>
                                ) : (
                                  <p className="text-[11px] text-gray-400">per kursi</p>
                                )}
                              </div>
                              <span className="inline-flex items-center gap-1.5 rounded-xl bg-green-700 px-4 py-2.5 text-xs font-semibold text-white transition group-hover:bg-green-800">
                                Pilih Jadwal
                                <ArrowRight className="h-3.5 w-3.5" />
                              </span>
                            </div>
                          </div>
                        </div>
                      </Link>
                    )
                  })}

                  <div className="flex flex-col items-center justify-between gap-3 pt-2 sm:flex-row">
                    <p className="text-[11px] text-gray-500">
                      Menampilkan {paginatedSchedules.length} dari {filteredSchedules.length} jadwal
                    </p>
                    <Pagination
                      currentPage={page}
                      totalPages={totalPages}
                      onPageChange={(nextPage) => {
                        setPage(nextPage)
                        window.scrollTo({ top: 0, behavior: 'smooth' })
                      }}
                    />
                  </div>
                </div>
              )}
            </section>
          </div>
        </div>
      </main>

      <Dialog
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        title="Filter Jadwal"
        maxWidth="sm"
      >
        <ScheduleFilterPanel
          priceMin={priceMin}
          effectivePriceMax={effectivePriceMax}
          maxPrice={maxPrice}
          onPriceMinChange={(value) => {
            setPriceMin(value)
            setPage(1)
          }}
          onPriceMaxChange={(value) => {
            setPriceMax(value > 0 ? value : null)
            setPage(1)
          }}
          selectedTime={selectedTime}
          onTimeChange={(value) => {
            setSelectedTime(value)
            setPage(1)
          }}
          facilities={allFacilities}
          selectedFacilities={selectedFacilities}
          onToggleFacility={toggleFacility}
          activeCount={activeFilterCount}
          onReset={resetFilters}
          idPrefix="mobile"
          embedded
        />
      </Dialog>

      <Footer />
    </div>
  )
}
