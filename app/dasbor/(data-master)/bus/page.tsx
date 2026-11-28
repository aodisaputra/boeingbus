'use client'

import Link from "next/link"
import { useEffect, useMemo, useState } from "react"
import {
  Armchair,
  Filter,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
  Eye,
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shadcn/select"
import { ScrollArea } from "@/components/shadcn/scroll-area"
import SeatMapReadOnly from "@/components/booking/SeatMapReadOnly"
import type { ScheduleSeatView } from "@/components/booking/SeatPicker"
import AnimatedTableRow from "@/components/custom/AnimatedTableRow"
import TableTimestamp from "@/components/dashboard/TableTimestamp"

type Facility = { id: string; name: string }

type Bus = {
  id: string
  name: string
  seat_capacity: number
  status: "ACTIVE" | "INACTIVE"
  facility: Facility[]
  createdAt?: string
  updatedAt?: string
}

type ApiResponse<T> = { data: T; total: number }
type SeatResponse = {
  data: {
    bus: { id: string; name: string; seat_capacity: number }
    seats: {
      id: string
      name: string
      row: number
      column: number
      kind: "PASSENGER" | "DRIVER"
    }[]
  }
}

const BLANK_FORM = {
  name: "",
  seat_capacity: 40,
  status: "ACTIVE" as "ACTIVE" | "INACTIVE",
  facilityIds: [] as string[],
}

export default function Buses() {
  const [filters, setFilters] = useState({
    page: 1,
    limit: 10,
    search: "",
    status: "",
    facilityIds: [] as string[],
    sortBy: "createdAt",
    sortDir: "desc" as "asc" | "desc",
  })

  const { data: busesRes, loading, refetch } = useFetch<ApiResponse<Bus[]>>("/api/buses", {
    ...filters,
    facilityIds: filters.facilityIds.join(","),
  })
  const { data: facilitiesRes } = useFetch<ApiResponse<Facility[]>>("/api/facilities", {
    page: 1,
    limit: 100,
  })

  const facilities = facilitiesRes?.data ?? []
  const buses = busesRes?.data ?? []
  const totalPages = busesRes ? Math.ceil(busesRes.total / filters.limit) : 0

  const [viewMode, setViewMode] = useState<"table" | "card">("table")
  const [formOpen, setFormOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [selectedBus, setSelectedBus] = useState<Bus | null>(null)
  const [previewBus, setPreviewBus] = useState<Bus | null>(null)
  const [previewSeats, setPreviewSeats] = useState<ScheduleSeatView[]>([])
  const [previewLoading, setPreviewLoading] = useState(false)
  const [isDesktop, setIsDesktop] = useState(false)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [form, setForm] = useState(BLANK_FORM)
  const [filterOpen, setFilterOpen] = useState(false)
  const [draftFilters, setDraftFilters] = useState({
    status: "",
    facilityIds: [] as string[],
  })

  const isValid = form.name.trim().length > 0 && Number(form.seat_capacity) > 0

  const activeFilterCount =
    Number(Boolean(filters.status)) +
    filters.facilityIds.length

  useEffect(() => {
    const media = window.matchMedia("(min-width: 1280px)")
    const update = () => setIsDesktop(media.matches)

    update()
    media.addEventListener("change", update)
    return () => media.removeEventListener("change", update)
  }, [])

  const showMobilePreview = Boolean(previewBus) && !isDesktop

  useEffect(() => {
    if (!previewBus) {
      setPreviewSeats([])
      return
    }

    setPreviewLoading(true)
    api
      .get<SeatResponse>(`/api/buses/${previewBus.id}/seats`)
      .then((response) => {
        setPreviewSeats(
          (response.data?.data?.seats || []).map((seat) => ({
            ...seat,
            status: "AVAILABLE",
          }))
        )
      })
      .catch(() => toast.error("Gagal memuat layout kursi."))
      .finally(() => setPreviewLoading(false))
  }, [previewBus])

  const selectedFacilitiesLabel = useMemo(() => {
    if (filters.facilityIds.length === 0) return "Fasilitas"
    if (filters.facilityIds.length === 1) {
      return facilities.find((facility) => facility.id === filters.facilityIds[0])?.name || "Fasilitas"
    }
    return `${filters.facilityIds.length} fasilitas`
  }, [filters.facilityIds, facilities])

  function openCreate() {
    setSelectedBus(null)
    setForm(BLANK_FORM)
    setFormOpen(true)
  }

  function openEdit(bus: Bus) {
    setSelectedBus(bus)
    setForm({
      name: bus.name,
      seat_capacity: bus.seat_capacity,
      status: bus.status || "ACTIVE",
      facilityIds: bus.facility.map((item) => item.id),
    })
    setFormOpen(true)
  }

  function toggleFacility(id: string) {
    setForm((current) => ({
      ...current,
      facilityIds: current.facilityIds.includes(id)
        ? current.facilityIds.filter((item) => item !== id)
        : [...current.facilityIds, id],
    }))
  }

  function toggleFilterFacility(id: string) {
    setFilters((current) => ({
      ...current,
      page: 1,
      facilityIds: current.facilityIds.includes(id)
        ? current.facilityIds.filter((item) => item !== id)
        : [...current.facilityIds, id],
    }))
  }

  async function handleSubmit() {
    if (!isValid) {
      toast.error("Nama dan kapasitas bus wajib diisi.")
      return
    }

    setSaving(true)
    try {
      if (selectedBus) {
        await api.put(`/api/buses/${selectedBus.id}`, form)
        toast.success("Bus berhasil diperbarui.")
      } else {
        await api.post("/api/buses", form)
        toast.success("Bus berhasil dibuat.")
      }
      setFormOpen(false)
      refetch()
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Gagal menyimpan bus.")
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!selectedBus) return
    setDeleting(true)
    try {
      await api.delete(`/api/buses/${selectedBus.id}`)
      toast.success("Bus berhasil dihapus.")
      setDeleteOpen(false)
      if (previewBus?.id === selectedBus.id) setPreviewBus(null)
      refetch()
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Gagal menghapus bus.")
    } finally {
      setDeleting(false)
    }
  }

  return (
    <section className="space-y-5">
      <DashboardPageHeader
        title="Daftar Bus"
        description="Kelola unit bus, fasilitas, status, dan konfigurasi kursi."
        primaryActions={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Tambah Bus
          </Button>
        }
        filters={
          <>
            <SearchBar
              onSearch={(value) => setFilters((prev) => ({ ...prev, search: value, page: 1 }))}
              placeholder="Cari nama unit..."
              className="w-full min-w-[220px] max-w-xs"
            />
            <div className="flex shrink-0 items-center gap-2">
              <Button
                type="button"
                variant="outline"
                className="h-10 gap-2"
                onClick={() => {
                  setDraftFilters({
                    status: filters.status,
                    facilityIds: filters.facilityIds,
                  })
                  setFilterOpen(true)
                }}
              >
                <Filter className="h-4 w-4" />
                Filter
                {activeFilterCount > 0 && <Badge variant="secondary">{activeFilterCount}</Badge>}
              </Button>
              <SortControl
                label="Tanggal dibuat"
                direction={filters.sortDir}
                ascLabel="Terlama"
                descLabel="Terbaru"
                onChange={(sortDir) =>
                  setFilters((prev) => ({ ...prev, sortDir, page: 1 }))
                }
              />
            </div>
          </>
        }
        actions={
          <>
            <ViewToggle view={viewMode} onChange={setViewMode} />
            <RefreshButton onClick={() => refetch()} loading={loading} />
          </>
        }
      />

      {loading ? (
        <Loading />
      ) : (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="min-w-0 space-y-4">
            {viewMode === "table" ? (
              <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white shadow-sm">
                <table className="min-w-full text-sm">
                  <thead className="border-b border-gray-200 bg-gray-50 text-left text-xs uppercase tracking-wider text-gray-500">
                    <tr>
                      <th className="w-12 px-4 py-3 text-center">No</th>
                      <th className="px-5 py-3">Unit</th>
                      <th className="px-5 py-3">Kursi</th>
                      <th className="px-5 py-3">Fasilitas</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3">Dibuat / Diubah</th>
                      <th className="px-5 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {buses.map((bus, index) => (
                      <AnimatedTableRow
                        key={bus.id}
                        index={index}
                        onClick={() => setPreviewBus(bus)}
                        className={`cursor-pointer transition hover:bg-green-50/40 ${
                          previewBus?.id === bus.id ? "bg-green-50/70" : ""
                        }`}
                      >
                        <td className="px-4 py-4 text-center font-mono text-xs text-gray-400">{(filters.page - 1) * filters.limit + index + 1}</td>
                        <td className="px-5 py-4 font-semibold text-gray-900">{bus.name}</td>
                        <td className="px-5 py-4">{bus.seat_capacity} kursi</td>
                        <td className="px-5 py-4">
                          <div className="flex flex-wrap gap-1">
                            {bus.facility.map((item) => (
                              <Badge key={item.id} variant="outline">{item.name}</Badge>
                            ))}
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <Badge variant={bus.status === "ACTIVE" ? "default" : "secondary"}>
                            {bus.status === "ACTIVE" ? "Aktif" : "Nonaktif"}
                          </Badge>
                        </td>
                        <td className="px-5 py-4">
                          <TableTimestamp createdAt={bus.createdAt} updatedAt={bus.updatedAt} />
                        </td>
                        <td className="px-5 py-4 text-right" onClick={(event) => event.stopPropagation()}>
                          <BusActions
                            bus={bus}
                            onPreview={() => setPreviewBus(bus)}
                            onEdit={() => openEdit(bus)}
                            onDelete={() => {
                              setSelectedBus(bus)
                              setDeleteOpen(true)
                            }}
                          />
                        </td>
                      </AnimatedTableRow>
                    ))}
                    {buses.length === 0 && (
                      <tr>
                        <td colSpan={8} className="py-12 text-center text-sm text-gray-400">
                          Tidak ada bus sesuai filter.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {buses.map((bus) => (
                  <div
                    key={bus.id}
                    onClick={() => setPreviewBus(bus)}
                    className={`cursor-pointer rounded-2xl border bg-white p-5 shadow-sm transition hover:border-green-300 ${
                      previewBus?.id === bus.id ? "border-green-400" : "border-gray-200"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-base font-semibold text-gray-900">{bus.name}</p>
                        <p className="mt-0.5 text-xs text-gray-500">
                          {bus.seat_capacity} kursi
                        </p>
                      </div>
                      <div onClick={(event) => event.stopPropagation()}>
                        <BusActions
                          bus={bus}
                          onPreview={() => setPreviewBus(bus)}
                          onEdit={() => openEdit(bus)}
                          onDelete={() => {
                            setSelectedBus(bus)
                            setDeleteOpen(true)
                          }}
                        />
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {bus.facility.map((item) => (
                        <Badge key={item.id} variant="outline">{item.name}</Badge>
                      ))}
                    </div>
                    <Badge className="mt-3" variant={bus.status === "ACTIVE" ? "default" : "secondary"}>
                      {bus.status === "ACTIVE" ? "Aktif" : "Nonaktif"}
                    </Badge>
                  </div>
                ))}
              </div>
            )}

            <TablePagination
              currentPage={filters.page}
              totalPages={totalPages}
              limit={filters.limit}
              onPageChange={(page) => setFilters((prev) => ({ ...prev, page }))}
              onLimitChange={(limit) => setFilters((prev) => ({ ...prev, limit, page: 1 }))}
            />
          </div>

          <aside className="hidden xl:block">
            <div className="sticky top-24 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
              {previewBus ? (
                <>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-gray-900">{previewBus.name}</p>
                      <p className="text-xs text-gray-500">
                        {previewBus.seat_capacity} kursi
                      </p>
                    </div>
                    <Button variant="outline" size="sm" asChild>
                      <Link href={`/dasbor/bus/${previewBus.id}/kursi`}>
                        <Armchair className="h-3.5 w-3.5" />
                        Atur
                      </Link>
                    </Button>
                  </div>
                  <div className="mt-4">
                    {previewLoading ? (
                      <div className="flex justify-center py-10">
                        <Loading />
                      </div>
                    ) : (
                      <SeatMapReadOnly seats={previewSeats} compact />
                    )}
                  </div>
                </>
              ) : (
                <div className="py-16 text-center">
                  <Armchair className="mx-auto h-8 w-8 text-gray-300" />
                  <p className="mt-3 text-sm font-medium text-gray-600">Pilih bus</p>
                  <p className="mt-1 text-xs text-gray-400">
                    Klik salah satu row untuk melihat layout kursi.
                  </p>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      <FilterDialog
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        title="Filter Bus"
        activeCount={activeFilterCount}
        onReset={() =>
          setDraftFilters({ status: "", facilityIds: [] })
        }
        onApply={() => {
          setFilters((prev) => ({
            ...prev,
            status: draftFilters.status,
            facilityIds: draftFilters.facilityIds,
            page: 1,
          }))
          setFilterOpen(false)
        }}
      >
        <div className="space-y-1.5">
          <Label>Status</Label>
          <Select
            value={draftFilters.status || "ALL"}
            onValueChange={(value) =>
              setDraftFilters((prev) => ({
                ...prev,
                status: value === "ALL" ? "" : value,
              }))
            }
          >
            <SelectTrigger><SelectValue placeholder="Semua status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Semua Status</SelectItem>
              <SelectItem value="ACTIVE">Aktif</SelectItem>
              <SelectItem value="INACTIVE">Nonaktif</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label>Fasilitas</Label>
          <ScrollArea className="max-h-56 rounded-xl border border-gray-200 p-3">
            <div className="space-y-2">
              {facilities.map((facility) => (
                <div key={facility.id} className="flex items-center gap-2 text-xs text-gray-600">
                  <Checkbox
                    id={`filter-facility-${facility.id}`}
                    checked={draftFilters.facilityIds.includes(facility.id)}
                    onCheckedChange={() =>
                      setDraftFilters((prev) => ({
                        ...prev,
                        facilityIds: prev.facilityIds.includes(facility.id)
                          ? prev.facilityIds.filter((id) => id !== facility.id)
                          : [...prev.facilityIds, facility.id],
                      }))
                    }
                  />
                  <Label htmlFor={`filter-facility-${facility.id}`} className="cursor-pointer text-xs font-normal">
                    {facility.name}
                  </Label>
                </div>
              ))}
            </div>
          </ScrollArea>
        </div>
      </FilterDialog>

      <Dialog
        open={showMobilePreview}
        onClose={() => setPreviewBus(null)}
        title="Preview Kursi"
        subtitle={
          previewBus
            ? `${previewBus.name} · ${previewBus.seat_capacity} kursi`
            : undefined
        }
        maxWidth="xl"
        busy={previewLoading}
        busyLabel="Memuat layout kursi..."
      >
        {previewBus && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-gray-900">
                  {previewBus.name}
                </p>
                <p className="text-xs text-gray-500">
                  {previewBus.seat_capacity} kursi
                </p>
              </div>
              <Button variant="outline" size="sm" asChild>
                <Link href={`/dasbor/bus/${previewBus.id}/kursi`}>
                  <Armchair className="h-3.5 w-3.5" />
                  Atur Kursi
                </Link>
              </Button>
            </div>

            {previewLoading ? (
              <div className="flex justify-center py-10">
                <Loading />
              </div>
            ) : (
              <SeatMapReadOnly seats={previewSeats} compact />
            )}
          </div>
        )}
      </Dialog>

      <Dialog open={formOpen} onClose={() => setFormOpen(false)} title={selectedBus ? "Edit Bus" : "Tambah Bus"} subtitle="Atur identitas, status, fasilitas, dan kapasitas awal bus." maxWidth="lg" busy={saving} busyLabel="Menyimpan bus...">
        <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Nama Unit</Label>
              <Input
                value={form.name}
                onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
                placeholder="Contoh: Boeing Express 01"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Kapasitas</Label>
                <Input
                  type="number"
                  min={1}
                  disabled={Boolean(selectedBus)}
                  value={form.seat_capacity}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, seat_capacity: Number(event.target.value) }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label>Status</Label>
                <Select
                  value={form.status}
                  onValueChange={(value: "ACTIVE" | "INACTIVE") =>
                    setForm((prev) => ({ ...prev, status: value }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ACTIVE">Aktif</SelectItem>
                    <SelectItem value="INACTIVE">Nonaktif</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            {selectedBus && (
              <p className="text-[11px] text-gray-400">
                Kapasitas mengikuti layout kursi. Gunakan halaman Atur Kursi untuk mengubahnya.
              </p>
            )}
            <div className="space-y-2">
              <Label>Fasilitas</Label>
              <ScrollArea className="max-h-40 rounded-xl border border-gray-200 p-3">
                <div className="grid grid-cols-2 gap-2">
                  {facilities.map((facility) => (
                    <label key={facility.id} className="flex items-center gap-2 text-xs text-gray-600">
                      <Checkbox
                        checked={form.facilityIds.includes(facility.id)}
                        onCheckedChange={() => toggleFacility(facility.id)}
                      />
                      {facility.name}
                    </label>
                  ))}
                </div>
              </ScrollArea>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <Button variant="outline" onClick={() => setFormOpen(false)}>
                Batal
              </Button>
              <Button onClick={handleSubmit} disabled={!isValid} loading={saving}>
                {selectedBus ? "Simpan Perubahan" : "Tambah Bus"}
              </Button>
            </div>
          </div>
      </Dialog>

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        title="Hapus Bus"
        description={<>Hapus <strong>{selectedBus?.name}</strong>? Semua jadwal yang belum memiliki booking akan ikut terdampak. Tindakan ini tidak dapat dibatalkan.</>}
        busy={deleting}
        busyLabel="Menghapus bus..."
      />
    </section>
  )
}

function BusActions({
  bus,
  onPreview,
  onEdit,
  onDelete,
}: {
  bus: Bus
  onPreview: () => void
  onEdit: () => void
  onDelete: () => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="icon" aria-label="Aksi bus">
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={onPreview}>
          <Eye className="h-3.5 w-3.5" />
          Preview Kursi
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href={`/dasbor/bus/${bus.id}/kursi`}>
            <Armchair className="h-3.5 w-3.5" />
            Atur Kursi
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={onEdit}>
          <Pencil className="h-3.5 w-3.5" />
          Edit
        </DropdownMenuItem>
        <DropdownMenuItem className="text-red-600 focus:bg-red-50" onClick={onDelete}>
          <Trash2 className="h-3.5 w-3.5" />
          Hapus
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
