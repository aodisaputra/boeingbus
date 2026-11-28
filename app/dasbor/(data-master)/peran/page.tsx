'use client'

import { useState } from 'react'
import { getRoleLabel } from "@/lib/role-labels"
import { Shield } from 'lucide-react'
import { useFetch } from '@/hooks/useFetch'
import {
  DashboardPageHeader,
  Loading,
  TablePagination,
  RefreshButton,
  SearchBar,
  SortControl,
  ViewToggle,
} from '@/components'
import AnimatedTableRow from '@/components/custom/AnimatedTableRow'
import TableTimestamp from '@/components/dashboard/TableTimestamp'
import { Badge } from '@/components/shadcn/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/shadcn/select'

type Role = {
  id: string
  name: string
  code: string
  createdAt: string
  updatedAt: string
}

type ApiResponse<T> = {
  data: T
  total: number
}

export default function RolesPage() {
  const [filters, setFilters] = useState({
    page: 1,
    limit: 10,
    search: '',
    code: '',
    sortBy: 'createdAt',
    sortDir: 'desc' as 'asc' | 'desc',
  })
  const { data, loading, refetch } = useFetch<ApiResponse<Role[]>>('/api/roles', filters)
  const roles = data?.data ?? []
  const totalPages = data ? Math.ceil(data.total / filters.limit) : 0
  const [viewMode, setViewMode] = useState<'table' | 'card'>('table')

  const rowNumber = (index: number) => (filters.page - 1) * filters.limit + index + 1

  return (
    <section className="space-y-5">
      <DashboardPageHeader
        title="Daftar Peran"
        description="Daftar role sistem. Data role bersifat read-only."
        primaryActions={null}
        filters={
          <>
            <SearchBar
              onSearch={(value) => setFilters((prev) => ({ ...prev, search: value, page: 1 }))}
              placeholder="Cari nama atau kode role..."
              className="w-full min-w-[220px] max-w-xs"
            />
            <Select
              value={filters.code || 'ALL'}
              onValueChange={(value) =>
                setFilters((prev) => ({ ...prev, code: value === 'ALL' ? '' : value, page: 1 }))
              }
            >
              <SelectTrigger className="w-36"><SelectValue placeholder="Semua Kode" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Kode</SelectItem>
                <SelectItem value="ADM">ADM</SelectItem>
                <SelectItem value="OPT">OPT</SelectItem>
                <SelectItem value="STAFF">STAFF</SelectItem>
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
      ) : viewMode === 'table' ? (
        <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white shadow-sm">
          <table className="min-w-full text-sm">
            <thead className="border-b border-gray-200 bg-gray-50/80 text-left text-[11px] uppercase tracking-wider text-gray-500">
              <tr>
                <th className="w-12 px-4 py-3 text-center">No</th>
                <th className="px-5 py-3">Nama</th>
                <th className="px-5 py-3">Kode</th>
                <th className="px-5 py-3">Dibuat / Diubah</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {roles.map((role, index) => (
                <AnimatedTableRow key={role.id} index={index} className="hover:bg-green-50/30">
                  <td className="px-4 py-4 text-center font-mono text-xs text-gray-400">
                    {rowNumber(index)}
                  </td>
                  <td className="px-5 py-4 font-medium text-gray-900">{getRoleLabel(role.code, role.name)}</td>
                  <td className="px-5 py-4">
                    <Badge variant="outline" className="font-mono uppercase">{role.code}</Badge>
                  </td>
                  <td className="px-5 py-4">
                    <TableTimestamp createdAt={role.createdAt} updatedAt={role.updatedAt} />
                  </td>
                </AnimatedTableRow>
              ))}
              {roles.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-5 py-14 text-center text-sm text-gray-400">
                    Tidak ada role.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {roles.map((role, index) => (
            <div key={role.id} className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-green-50 text-green-700">
                  <Shield className="h-4 w-4" />
                </span>
                <span className="text-[10px] font-mono text-gray-400">
                  #{rowNumber(index)}
                </span>
              </div>
              <p className="mt-3 text-base font-semibold text-gray-900">{getRoleLabel(role.code, role.name)}</p>
              <Badge variant="outline" className="mt-2 font-mono uppercase">{role.code}</Badge>
              <div className="mt-4 border-t border-gray-100 pt-3">
                <TableTimestamp createdAt={role.createdAt} updatedAt={role.updatedAt} />
              </div>
            </div>
          ))}
          {roles.length === 0 && (
            <div className="col-span-full rounded-2xl border border-dashed border-gray-300 bg-white p-10 text-center text-sm text-gray-500">
              Tidak ada role.
            </div>
          )}
        </div>
      )}

            <TablePagination
        currentPage={filters.page}
        totalPages={totalPages}
        limit={filters.limit}
        onPageChange={(page) => setFilters((current) => ({ ...current, page }))}
        onLimitChange={(limit) => setFilters((current) => ({ ...current, limit, page: 1 }))}
      />
    </section>
  )
}
