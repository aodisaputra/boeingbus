'use client'

import { useState } from "react"
import { getRoleLabel } from "@/lib/role-labels"
import { useSession } from "next-auth/react"
import { KeyRound, LoaderCircle, Plus, RefreshCw, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { useFetch } from "@/hooks/useFetch"
import api from "@/lib/axios"
import {
  DashboardPageHeader,
  Dialog,
  Loading,
  TablePagination,
  RefreshButton,
  SearchBar,
  SortControl,
  ViewToggle,
} from "@/components"
import { Button } from "@/components/shadcn/button"
import SearchableSelect from "@/components/shadcn/searchable-select"
import { Input } from "@/components/shadcn/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shadcn/select"
import AnimatedTableRow from "@/components/custom/AnimatedTableRow"
import TableTimestamp from "@/components/dashboard/TableTimestamp"
import TableActionMenu from "@/components/dashboard/TableActionMenu"
import { ConfirmDialog } from "@/components"

type User = {
  id: string
  name: string
  fullName: string | null
  email: string | null
  phoneNumber: string | null
  isVerified: boolean
  totpEnabled: boolean
  deletionRequestedAt: string | null
  role: {
    id: string
    name: string
    code: string
  }
  createdAt: string
  updatedAt: string
}

type Role = {
  id: string
  name: string
  code: string
}

type ApiResponse<T> = {
  data: T
  total: number
}

const INPUT =
  "w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm text-gray-900 outline-none transition focus:border-green-600 focus:ring-4 focus:ring-green-600/10"

const BLANK_FORM = {
  name: "",
  roleId: "",
}

export default function UsersPage() {
  const { data: session } = useSession()
  const [filters, setFilters] = useState({ page: 1, limit: 10, search: "", roleId: "", status: "", sortBy: "createdAt", sortDir: "desc" as "asc" | "desc" })
  const { data, loading, refetch } = useFetch<ApiResponse<User[]>>("/api/users", filters)
  const { data: roleRes } = useFetch<ApiResponse<Role[]>>("/api/roles", {
    page: 1,
    limit: 100,
  })

  const users = data?.data ?? []
  const roles = (roleRes?.data ?? []).filter((role) => role.code !== "ADM")
  const totalPages = data ? Math.ceil(data.total / filters.limit) : 0

  const [viewMode, setViewMode] = useState<"table" | "card">("table")
  const [modal, setModal] = useState<"add" | "delete" | "password" | null>(null)
  const [selected, setSelected] = useState<User | null>(null)
  const [form, setForm] = useState(BLANK_FORM)
  const [submitting, setSubmitting] = useState(false)
  const [resettingPasswordId, setResettingPasswordId] = useState<string | null>(null)
  const [generatedPassword, setGeneratedPassword] = useState("")
  const [createdName, setCreatedName] = useState("")
  const [passwordMode, setPasswordMode] = useState<"created" | "reset">("created")
  const [resetPasswordConfirm, setResetPasswordConfirm] = useState<User | null>(null)

  const closeModal = () => {
    setModal(null)
    setSelected(null)
    setForm(BLANK_FORM)
    setGeneratedPassword("")
    setCreatedName("")
    setPasswordMode("created")
  }

  const canDelete = (user: User) => user.id !== session?.user?.id

  async function handleAdd() {
    if (!form.name.trim() || !form.roleId) {
      toast.error("Nama user dan role wajib diisi.")
      return
    }

    setSubmitting(true)
    try {
      const response = await api.post("/api/users", form)
      setGeneratedPassword(response.data?.generatedPassword || "")
      setCreatedName(response.data?.data?.name || form.name.trim())
      setPasswordMode("created")
      setModal("password")
      setForm(BLANK_FORM)
      refetch()
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Gagal membuat user.")
    } finally {
      setSubmitting(false)
    }
  }

  async function resetAccount(user: User) {
    setResettingPasswordId(user.id)
    try {
      const response = await api.post(`/api/users/${user.id}/reset-account`)
      setGeneratedPassword(response.data?.generatedPassword || "")
      setCreatedName(user.fullName || user.name)
      setPasswordMode("reset")
      setResetPasswordConfirm(null)
      setModal("password")
      refetch()
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Gagal reset password.")
    } finally {
      setResettingPasswordId(null)
    }
  }

  async function handleDelete() {
    if (!selected) return

    setSubmitting(true)
    try {
      await api.delete(`/api/users/${selected.id}`)
      toast.success("User berhasil dihapus.")
      closeModal()
      refetch()
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Gagal menghapus user.")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section>
      <DashboardPageHeader
        title="Daftar Pengguna"
        description="Tambah akun, reset akun, dan hapus pengguna. Hanya admin yang dapat melakukan reset dan hapus."
        primaryActions={
          <Button
            type="button"
            className="h-10 px-4 text-xs"
            onClick={() => {
              setForm(BLANK_FORM)
              setModal("add")
            }}
          >
            <Plus className="h-4 w-4" />
            Tambah User
          </Button>
        }
        filters={
          <>
            <SearchBar
              onSearch={(value) => setFilters((prev) => ({ ...prev, search: value, page: 1 }))}
              placeholder="Cari nama, email, telepon..."
              className="w-full min-w-[220px] max-w-xs"
            />
            <SearchableSelect
              value={filters.roleId || "ALL"}
              options={[
                { value: "ALL", label: "Semua Role" },
                ...roles.map((role) => ({ value: role.id, label: getRoleLabel(role.code, role.name) })),
              ]}
              onChange={(value) =>
                setFilters((prev) => ({ ...prev, roleId: value === "ALL" ? "" : value, page: 1 }))
              }
              placeholder="Semua Role"
              searchPlaceholder="Cari role..."
              className="w-40"
            />
            <Select
              value={filters.status || "ALL"}
              onValueChange={(value) =>
                setFilters((prev) => ({ ...prev, status: value === "ALL" ? "" : value, page: 1 }))
              }
            >
              <SelectTrigger className="w-40"><SelectValue placeholder="Status Akun" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Status</SelectItem>
                <SelectItem value="verified">Terverifikasi</SelectItem>
                <SelectItem value="unverified">Belum Aktif</SelectItem>
                <SelectItem value="deletion_requested">Minta Hapus</SelectItem>
              </SelectContent>
            </Select>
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
      ) : (
        <>
          {viewMode === "table" ? (
            <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white shadow-sm">
              <table className="min-w-full bg-white text-sm">
                <thead className="border-b border-gray-200 bg-gray-50 text-left text-xs uppercase tracking-wider text-gray-500">
                  <tr>
                    <th className="w-12 px-4 py-3 text-center">No</th>
                    <th className="px-5 py-3">Nama</th>
                    <th className="px-5 py-3">Username</th>
                    <th className="px-5 py-3">Email</th>
                    <th className="px-5 py-3">No. HP</th>
                    <th className="px-5 py-3">Role</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Dibuat / Diubah</th>
                    <th className="px-5 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {users.map((user, index) => (
                    <AnimatedTableRow key={user.id} index={index} className="hover:bg-green-50/30">
                      <td className="px-4 py-4 text-center font-mono text-xs text-gray-400">{(filters.page - 1) * filters.limit + index + 1}</td>
                      <td className="px-5 py-4 font-semibold">{user.fullName}</td>
                      <td className="px-6 py-4 font-mono text-xs text-gray-500">
                        @{user.name}
                      </td>
                      <td className="px-5 py-4">{user.email || "-"}</td>
                      <td className="px-5 py-4">{user.phoneNumber || "-"}</td>
                      <td className="px-5 py-4">
                        <span className="rounded-md border border-gray-200 bg-gray-50 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider">
                          {getRoleLabel(user.role.code, user.role.name)}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        {user.deletionRequestedAt ? (
                          <span className="rounded-full bg-amber-50 px-2 py-1 text-[10px] font-semibold text-amber-700">
                            Minta Hapus
                          </span>
                        ) : user.isVerified ? (
                          <span className="rounded-full bg-green-50 px-2 py-1 text-[10px] font-semibold text-green-700">
                            Terverifikasi
                          </span>
                        ) : (
                          <span className="rounded-full bg-gray-100 px-2 py-1 text-[10px] font-semibold text-gray-600">
                            Belum Aktif
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <TableTimestamp createdAt={user.createdAt} updatedAt={user.updatedAt} />
                      </td>
                      <td className="px-5 py-4 text-right">
                        <TableActionMenu
                          items={[
                            {
                              label: "Reset Akun",
                              icon: RefreshCw,
                              onSelect: () => setResetPasswordConfirm(user),
                              disabled: resettingPasswordId === user.id,
                            },
                            {
                              label: "Hapus User",
                              icon: Trash2,
                              onSelect: () => {
                                setSelected(user)
                                setModal("delete")
                              },
                              destructive: true,
                              disabled: !canDelete(user),
                              separatorBefore: true,
                            },
                          ]}
                        />                      </td>
                    </AnimatedTableRow>
                  ))}
                  {users.length === 0 && (
                    <tr>
                      <td colSpan={9} className="py-10 text-center text-gray-400">
                        Tidak ada user.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {users.map((user) => (
                <div
                  key={user.id}
                  className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-base font-semibold text-gray-900">
                        {user.fullName || user.name}
                      </p>
                      <p className="mt-0.5 truncate font-mono text-[11px] text-gray-400">
                        {user.name}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-md border border-gray-200 bg-gray-50 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-gray-600">
                      {getRoleLabel(user.role.code, user.role.name)}
                    </span>
                  </div>
                  <p className="mt-3 truncate text-xs text-gray-600">{user.email || "-"}</p>
                  <p className="mt-1 text-xs text-gray-500">{user.phoneNumber || "-"}</p>
                  <div className="mt-3">
                    {user.deletionRequestedAt ? (
                      <span className="rounded-full bg-amber-50 px-2 py-1 text-[10px] font-semibold text-amber-700">
                        Minta Hapus
                      </span>
                    ) : user.isVerified ? (
                      <span className="rounded-full bg-green-50 px-2 py-1 text-[10px] font-semibold text-green-700">
                        Terverifikasi
                      </span>
                    ) : (
                      <span className="rounded-full bg-gray-100 px-2 py-1 text-[10px] font-semibold text-gray-600">
                        Belum Aktif
                      </span>
                    )}
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2 border-t border-gray-100 pt-3">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setResetPasswordConfirm(user)}
                      loading={resettingPasswordId === user.id}
                    >
                      {resettingPasswordId !== user.id && <RefreshCw className="h-3.5 w-3.5" />}
                      Reset Akun
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={!canDelete(user)}
                      onClick={() => {
                        setSelected(user)
                        setModal("delete")
                      }}
                      className="border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Hapus
                    </Button>
                  </div>
                </div>
              ))}
              {users.length === 0 && (
                <div className="col-span-full rounded-2xl border border-dashed border-gray-300 bg-white p-10 text-center text-sm text-gray-500">
                  Tidak ada user.
                </div>
              )}
            </div>
          )}

                    <TablePagination
            currentPage={filters.page}
            totalPages={totalPages}
            limit={filters.limit}
            onPageChange={(page) => setFilters((prev) => ({ ...prev, page }))}
            onLimitChange={(limit) => setFilters((prev) => ({ ...prev, limit, page: 1 }))}
          />
        </>
      )}

      <Dialog
        open={modal === "add"}
        onClose={closeModal}
        title="Tambah User"
        subtitle="Cukup nama user dan role. Password dibuat otomatis."
        busy={submitting}
        busyLabel="Membuat user..."
      >
        <div className="space-y-4">
          <label className="space-y-1.5 text-xs font-medium text-gray-700">
            Username
            <Input
              className="font-normal"
              value={form.name}
              onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
              placeholder="contoh: kernet01"
            />
          </label>
          <label className="space-y-1.5 text-xs font-medium text-gray-700">
            Role
            <Select
              value={form.roleId || "NONE"}
              onValueChange={(value) =>
                setForm((prev) => ({ ...prev, roleId: value === "NONE" ? "" : value }))
              }
            >
              <SelectTrigger><SelectValue placeholder="Pilih Role" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="NONE">Pilih Role</SelectItem>
                {roles.map((role) => (
                  <SelectItem key={role.id} value={role.id}>
                    {getRoleLabel(role.code, role.name)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
          <p className="rounded-xl border border-green-200 bg-green-50 px-3 py-2 mt-4 text-[11px] text-green-800">
            Password sementara akan dibuat otomatis dan hanya ditampilkan satu kali.
            User wajib mengaktifkan TOTP dan mengganti password saat login pertama.
          </p>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={closeModal}>
              Batal
            </Button>
            <Button type="button" onClick={handleAdd} loading={submitting}>
              Tambah User
            </Button>
          </div>
        </div>
      </Dialog>

      <Dialog
        open={modal === "password"}
        onClose={closeModal}
        title={passwordMode === "reset" ? "Password Default Baru" : "Password Sementara"}
        subtitle="Salin password ini sebelum dialog ditutup."
      >
        <div className="space-y-4">
          <p className="text-sm text-gray-600">
            {passwordMode === "reset"
              ? `Akun ${createdName} telah direset. Berikan password sementara ini kepada user. Password hanya ditampilkan sekali.`
              : "Berikan password ini kepada user. Password hanya ditampilkan sekali."}
          </p>
          <div className="rounded-xl border border-green-200 bg-green-50 p-4">
            <p className="break-all font-mono text-lg font-bold text-green-900">
              {generatedPassword}
            </p>
          </div>
          <p className="text-xs text-gray-500">
            {passwordMode === "reset"
              ? "User wajib login dengan password sementara ini, mengaktifkan ulang TOTP, lalu membuat password baru."
              : "User wajib login, mengaktifkan TOTP, lalu membuat password baru."}
          </p>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                navigator.clipboard.writeText(generatedPassword)
                toast.success("Password disalin.")
              }}
            >
              Salin Password
            </Button>
            <Button type="button" onClick={closeModal}>
              Selesai
            </Button>
          </div>
        </div>
      </Dialog>

      <Dialog
        open={modal === "delete"}
        onClose={closeModal}
        title="Hapus User"
        subtitle="Akun akan dihapus permanen dan tidak dapat digunakan lagi."
        busy={submitting}
        busyLabel="Menghapus user..."
      >
        {selected && (
          <div className="space-y-5">
            <p className="text-sm text-gray-600">
              Hapus <strong>{selected.fullName || selected.name}</strong>? Tindakan ini
              permanen. User yang masih memiliki bus atau penugasan jadwal akan ditolak.
            </p>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={closeModal}>
                Batal
              </Button>
              <Button type="button" variant="danger" onClick={handleDelete} loading={submitting}>
                Hapus User
              </Button>
            </div>
          </div>
        )}
      </Dialog>
      <ConfirmDialog
        open={Boolean(resetPasswordConfirm)}
        onClose={() => setResetPasswordConfirm(null)}
        onConfirm={async () => {
          if (resetPasswordConfirm) await resetAccount(resetPasswordConfirm)
        }}
        title="Reset Akun"
        description={
          <>
            Reset akun untuk{" "}
            <strong>{resetPasswordConfirm?.fullName || resetPasswordConfirm?.name}</strong>?
            Password dan TOTP akan direset. User wajib melakukan aktivasi ulang TOTP dan membuat password baru.
          </>
        }
        confirmLabel="Reset Akun"
        busy={Boolean(
          resetPasswordConfirm && resettingPasswordId === resetPasswordConfirm.id
        )}
        busyLabel="Mereset akun..."
        tone="primary"
      />
    </section>
  )
}
