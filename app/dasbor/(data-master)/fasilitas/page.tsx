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

type Facility = { id: string; name: string; createdAt: string; updatedAt: string }
type ApiResponse<T> = { data: T; total: number }

export default function FacilitiesPage() {
  const [filters, setFilters] = useState({ page: 1, limit: 10, search: "", facilityId: "", sortBy: "createdAt", sortDir: "desc" as "asc" | "desc" })
  const { data, loading, refetch } = useFetch<ApiResponse<Facility[]>>("/api/facilities", filters)
  const facilities = data?.data ?? []
  const { data: facilityOptionsRes } = useFetch<ApiResponse<Facility[]>>("/api/facilities", { page: 1, limit: 100 })
  const facilityOptions = facilityOptionsRes?.data ?? []
  const totalPages = data ? Math.ceil(data.total / filters.limit) : 0

  const [viewMode, setViewMode] = useState<"table" | "card">("table")
  const [formOpen, setFormOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [selected, setSelected] = useState<Facility | null>(null)
  const [name, setName] = useState("")
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)

  function openCreate() {
    setSelected(null)
    setName("")
    setFormOpen(true)
  }

  function openEdit(facility: Facility) {
    setSelected(facility)
    setName(facility.name)
    setFormOpen(true)
  }

  async function save() {
    if (!name.trim()) {
      toast.error("Nama fasilitas wajib diisi.")
      return
    }
    setSaving(true)
    try {
      if (selected) {
        await api.put(`/api/facilities/${selected.id}`, { name })
        toast.success("Fasilitas diperbarui.")
      } else {
        await api.post("/api/facilities", { name })
        toast.success("Fasilitas dibuat.")
      }
      setFormOpen(false)
      refetch()
    } catch (error: any) {
      toast.error(error?.response?.data?.message || error?.response?.data?.error || "Gagal menyimpan fasilitas.")
    } finally {
      setSaving(false)
    }
  }

  async function remove() {
    if (!selected) return
    setDeleting(true)
    try {
      await api.delete(`/api/facilities/${selected.id}`)
      toast.success("Fasilitas dihapus.")
      setDeleteOpen(false)
      refetch()
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Gagal menghapus fasilitas.")
    } finally {
      setDeleting(false)
    }
  }

  const Actions = ({ facility }: { facility: Facility }) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="icon" aria-label="Aksi fasilitas">
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => openEdit(facility)}>
          <Pencil className="h-3.5 w-3.5" />
          Edit
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="text-red-600 focus:bg-red-50"
          onClick={() => {
            setSelected(facility)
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
        title="Daftar Fasilitas"
        description="Kelola fasilitas yang dapat dipasang pada unit bus."
        primaryActions={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Tambah Fasilitas
          </Button>
        }
        filters={
          <>
            <SearchBar
              onSearch={(value) => setFilters((prev) => ({ ...prev, search: value, page: 1 }))}
              placeholder="Cari fasilitas..."
              className="w-full min-w-[220px] max-w-xs"
            />
            <SearchableSelect
              value={filters.facilityId || "ALL"}
              options={[
                { value: "ALL", label: "Semua Fasilitas" },
                ...facilityOptions.map((facility) => ({ value: facility.id, label: facility.name })),
              ]}
              onChange={(value) =>
                setFilters((prev) => ({ ...prev, facilityId: value === "ALL" ? "" : value, page: 1 }))
              }
              placeholder="Semua Fasilitas"
              searchPlaceholder="Cari fasilitas..."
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
                <th className="px-5 py-3">Fasilitas</th>
                <th className="px-5 py-3">Dibuat / Diubah</th>
                <th className="px-5 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {facilities.map((facility, index) => (
                <AnimatedTableRow key={facility.id} index={index} className="hover:bg-green-50/30">
                  <td className="px-4 py-4 text-center font-mono text-xs text-gray-400">{(filters.page - 1) * filters.limit + index + 1}</td>
                  <td className="px-5 py-4 font-medium">{facility.name}</td>
                  <td className="px-5 py-4"><TableTimestamp createdAt={facility.createdAt} updatedAt={facility.updatedAt} /></td>
                  <td className="px-5 py-4 text-right"><Actions facility={facility} /></td>
                </AnimatedTableRow>
              ))}
              {facilities.length === 0 && (
                <tr><td colSpan={4} className="py-12 text-center text-gray-400">Tidak ada fasilitas.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {facilities.map((facility) => (
            <div key={facility.id} className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between">
                <Badge variant="outline">Fasilitas</Badge>
                <Actions facility={facility} />
              </div>
              <p className="mt-4 text-base font-semibold text-gray-900">{facility.name}</p>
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
        title={selected ? "Edit Fasilitas" : "Tambah Fasilitas"}
        subtitle="Nama fasilitas harus unik."
        busy={saving}
        busyLabel="Menyimpan fasilitas..."
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Nama Fasilitas</Label>
            <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Contoh: AC" />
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
        title="Hapus Fasilitas"
        description={<>Hapus <strong>{selected?.name}</strong>? Fasilitas yang masih dipakai bus tidak dapat dihapus.</>}
        busy={deleting}
        busyLabel="Menghapus fasilitas..."
      />
    </section>
  )
}
