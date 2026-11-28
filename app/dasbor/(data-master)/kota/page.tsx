'use client'

import { useState } from "react"
import { MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"
import api from "@/lib/axios"
import { useFetch } from "@/hooks/useFetch"
import {
  ConfirmDialog,
  DashboardPageHeader,
  Dialog,
  Loading,
  TablePagination,
  RefreshButton,
  SearchBar,
  SortControl,
  ViewToggle,
} from "@/components"
import { Badge } from "@/components/shadcn/badge"
import { Button } from "@/components/shadcn/button"
import SearchableSelect from "@/components/shadcn/searchable-select"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/shadcn/select"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/shadcn/dropdown-menu"
import { Input } from "@/components/shadcn/input"
import { Label } from "@/components/shadcn/label"
import AnimatedTableRow from "@/components/custom/AnimatedTableRow"
import TableTimestamp from "@/components/dashboard/TableTimestamp"

type City = { id: string; name: string; createdAt: string; updatedAt: string }
type ApiResponse<T> = { data: T; total: number }

export default function Cities() {
  const [filters, setFilters] = useState({ page: 1, limit: 10, search: "", cityId: "", sortBy: "createdAt", sortDir: "desc" as "asc" | "desc" })
  const { data, loading, refetch } = useFetch<ApiResponse<City[]>>("/api/cities", filters)
  const cities = data?.data ?? []
  const { data: cityOptionsRes } = useFetch<ApiResponse<City[]>>("/api/cities", { page: 1, limit: 100 })
  const cityOptions = cityOptionsRes?.data ?? []
  const totalPages = data ? Math.ceil(data.total / filters.limit) : 0

  const [viewMode, setViewMode] = useState<"table" | "card">("table")
  const [formOpen, setFormOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [selected, setSelected] = useState<City | null>(null)
  const [name, setName] = useState("")
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)

  function openCreate() {
    setSelected(null)
    setName("")
    setFormOpen(true)
  }

  function openEdit(city: City) {
    setSelected(city)
    setName(city.name)
    setFormOpen(true)
  }

  async function save() {
    if (!name.trim()) {
      toast.error("Nama kota wajib diisi.")
      return
    }
    setSaving(true)
    try {
      if (selected) {
        await api.put(`/api/cities/${selected.id}`, { name })
        toast.success("Kota diperbarui.")
      } else {
        await api.post("/api/cities", { name })
        toast.success("Kota dibuat.")
      }
      setFormOpen(false)
      refetch()
    } catch (error: any) {
      toast.error(error?.response?.data?.message || error?.response?.data?.error || "Gagal menyimpan kota.")
    } finally {
      setSaving(false)
    }
  }

  async function remove() {
    if (!selected) return
    setDeleting(true)
    try {
      await api.delete(`/api/cities/${selected.id}`)
      toast.success("Kota dihapus.")
      setDeleteOpen(false)
      refetch()
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Gagal menghapus kota.")
    } finally {
      setDeleting(false)
    }
  }

  const Actions = ({ city }: { city: City }) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="icon" aria-label="Aksi kota">
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => openEdit(city)}>
          <Pencil className="h-3.5 w-3.5" />
          Edit
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="text-red-600 focus:bg-red-50"
          onClick={() => {
            setSelected(city)
            setDeleteOpen(true)
          }}
        >
          <Trash2 className="h-3.5 w-3.5" />
          Hapus
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )

  return (
    <section className="space-y-5">
      <DashboardPageHeader
        title="Daftar Kota"
        description="Kelola kota asal dan tujuan jadwal."
        primaryActions={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Tambah Kota
          </Button>
        }
        filters={
          <>
            <SearchBar
              onSearch={(value) => setFilters((prev) => ({ ...prev, search: value, page: 1 }))}
              placeholder="Cari kota..."
              className="w-full min-w-[220px] max-w-xs"
            />
            <SearchableSelect
              value={filters.cityId || "ALL"}
              options={[
                { value: "ALL", label: "Semua Kota" },
                ...cityOptions.map((city) => ({ value: city.id, label: city.name })),
              ]}
              onChange={(value) =>
                setFilters((prev) => ({ ...prev, cityId: value === "ALL" ? "" : value, page: 1 }))
              }
              placeholder="Semua Kota"
              searchPlaceholder="Cari kota..."
              className="w-44"
            />
            <SortControl
              label="Tanggal dibuat"
              direction={filters.sortDir}
              ascLabel="Terlama"
              descLabel="Terbaru"
              onChange={(sortDir) =>
                setFilters((prev) => ({ ...prev, sortDir, page: 1 }))
              }
            />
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
      ) : viewMode === "table" ? (
        <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white shadow-sm">
          <table className="min-w-full text-sm">
            <thead className="border-b border-gray-200 bg-gray-50 text-left text-xs uppercase tracking-wider text-gray-500">
              <tr>
                <th className="w-12 px-4 py-3 text-center">No</th>
                <th className="px-5 py-3">Kota</th>
                <th className="px-5 py-3">Dibuat / Diubah</th>
                <th className="px-5 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {cities.map((city, index) => (
                <AnimatedTableRow key={city.id} index={index} className="hover:bg-green-50/30">
                  <td className="px-4 py-4 text-center font-mono text-xs text-gray-400">{(filters.page - 1) * filters.limit + index + 1}</td>
                  <td className="px-5 py-4 font-medium">{city.name}</td>
                  <td className="px-5 py-4"><TableTimestamp createdAt={city.createdAt} updatedAt={city.updatedAt} /></td>
                  <td className="px-5 py-4 text-right"><Actions city={city} /></td>
                </AnimatedTableRow>
              ))}
              {cities.length === 0 && (
                <tr><td colSpan={4} className="py-12 text-center text-gray-400">Tidak ada kota.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {cities.map((city) => (
            <div key={city.id} className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between">
                <Badge variant="outline">Kota</Badge>
                <Actions city={city} />
              </div>
              <p className="mt-4 text-base font-semibold text-gray-900">{city.name}</p>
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

      <Dialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={selected ? "Edit Kota" : "Tambah Kota"}
        subtitle="Nama kota harus unik."
        busy={saving}
        busyLabel="Menyimpan kota..."
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Nama Kota</Label>
            <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Contoh: Balikpapan" />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setFormOpen(false)}>Batal</Button>
            <Button onClick={save} loading={saving}>{selected ? "Simpan" : "Tambah"}</Button>
          </div>
        </div>
      </Dialog>

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={remove}
        title="Hapus Kota"
        description={<>Hapus <strong>{selected?.name}</strong>? Kota yang dipakai jadwal tidak dapat dihapus.</>}
        busy={deleting}
        busyLabel="Menghapus kota..."
      />
    </section>
  )
}
