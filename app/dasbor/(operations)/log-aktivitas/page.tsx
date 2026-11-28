'use client'

import { useState } from 'react'
import { Search, UserRound } from 'lucide-react'
import { useFetch } from '@/hooks/useFetch'
import {
  DashboardPageHeader,
  Loading,
  TablePagination,
  RefreshButton,
  SortControl,
  ViewToggle,
} from '@/components'
import { Badge } from '@/components/shadcn/badge'
import { Input } from '@/components/shadcn/input'
import {
  getActorName,
  getActorTypeBadge,
  getActorTypeLabel,
} from '@/lib/history-meta'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/shadcn/select'
import {
  ACTIVITY_ACTIONS,
  getActivityActionLabel,
} from '@/data/activity-actions'
import type { SortDir } from '@/lib/sort'
import AnimatedTableRow from "@/components/custom/AnimatedTableRow"
import TableTimestamp from "@/components/dashboard/TableTimestamp"

type ActivityLog = {
  id: string
  action: string
  actorType: string
  description: string
  createdAt: string
  updatedAt: string
  user: {
    id: string
    name: string
    fullName: string | null
    email: string | null
  } | null
}

type ApiResponse = {
  data: ActivityLog[]
  total: number
  actions: string[]
}

const SORT_OPTIONS = [
  { value: 'createdAt', label: 'Tanggal & waktu' },
  { value: 'user', label: 'Nama aktor' },
  { value: 'action', label: 'Tipe aksi' },
]

function fmtDateTime(value: string) {
  return new Date(value).toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Makassar',
  })
}

function actorName(log: ActivityLog) {
  return getActorName(log.user, log.actorType)
}

export default function ActivityLogsPage() {
  const [viewMode, setViewMode] = useState<'table' | 'card'>('table')
  const [searchInput, setSearchInput] = useState('')
  const [filters, setFilters] = useState({
    page: 1,
    limit: 15,
    search: '',
    action: '',
    sortBy: 'createdAt',
    sortDir: 'desc' as SortDir,
  })

  const { data, loading, refetch } = useFetch<ApiResponse>('/api/activity-logs', filters)
  const logs = data?.data ?? []
  const totalPages = data ? Math.ceil(data.total / filters.limit) : 0

  return (
    <section className="space-y-5">
      <DashboardPageHeader
        title="Log Aktivitas"
        description="Catatan aktivitas aktor di dalam sistem."
        filters={
          <>
            <div className="relative min-w-[200px] flex-1 md:max-w-xs">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-green-700" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    setFilters((current) => ({ ...current, search: searchInput, page: 1 }))
                  }
                }}
                placeholder="Cari aktor atau aktivitas..."
                className="pl-9"
              />
            </div>
            <Select
              value={filters.action || 'ALL'}
              onValueChange={(value) =>
                setFilters((current) => ({
                  ...current,
                  action: value === 'ALL' ? '' : value,
                  page: 1,
                }))
              }
            >
              <SelectTrigger className="w-40"><SelectValue placeholder="Semua Aksi" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Aksi</SelectItem>
                {ACTIVITY_ACTIONS.map((action) => (
                  <SelectItem key={action} value={action}>
                    {getActivityActionLabel(action)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <SortControl
              label="Tanggal & waktu"
              direction={filters.sortDir}
              ascLabel="Terlama"
              descLabel="Terbaru"
              onChange={(sortDir) =>
                setFilters((current) => ({ ...current, sortDir, page: 1 }))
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
            <thead className="border-b border-gray-200 bg-gray-50 text-left text-xs uppercase tracking-wider text-gray-500">
              <tr>
                <th className="w-12 px-4 py-3 text-center">No</th>
                <th className="px-4 py-3">Aktor</th>
                <th className="px-4 py-3">Tipe Aktor</th>
                <th className="px-4 py-3">Aksi</th>
                <th className="px-4 py-3">Deskripsi</th>
                <th className="px-4 py-3">Dibuat / Diubah</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {logs.map((log, index) => (
                <AnimatedTableRow key={log.id} index={index} className="hover:bg-green-50/30">
                  <td className="px-4 py-3 text-center font-mono text-xs text-gray-400">{(filters.page - 1) * filters.limit + index + 1}</td>
                  <td className="px-4 py-3 text-xs">
                    <p className="font-semibold text-gray-800">{actorName(log)}</p>
                    {log.user?.name && log.user.fullName && (
                      <p className="font-mono text-[10px] text-gray-400">
                        @{log.user.name}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant="outline" className={getActorTypeBadge(log.actorType)}>
                      {getActorTypeLabel(log.actorType)}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-green-50 px-2 py-1 text-[10px] font-semibold text-green-700">
                      {getActivityActionLabel(log.action)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-600">{log.description}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-gray-500">
                    <TableTimestamp createdAt={log.createdAt} updatedAt={log.updatedAt} />
                  </td>
                </AnimatedTableRow>
              ))}
              {logs.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-sm text-gray-400">
                    Belum ada activity log.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {logs.map((log) => (
            <div key={log.id} className="rounded-2xl border border-gray-200 bg-white p-4 shadow-xs">
              <div className="flex items-start justify-between gap-2">
                <span className="rounded-full bg-green-50 px-2 py-1 text-[10px] font-semibold text-green-700">
                  {getActivityActionLabel(log.action)}
                </span>
                <span className="text-[10px] text-gray-400">{fmtDateTime(log.createdAt)}</span>
              </div>
              <p className="mt-3 text-sm text-gray-700">{log.description}</p>
              <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-gray-100 pt-2 text-[11px] text-gray-500">
                <UserRound className="h-3.5 w-3.5" />
                {actorName(log)}
                <Badge variant="outline" className={getActorTypeBadge(log.actorType)}>
                  {getActorTypeLabel(log.actorType)}
                </Badge>
              </div>
            </div>
          ))}
          {logs.length === 0 && (
            <div className="col-span-full rounded-2xl border border-dashed border-gray-300 p-10 text-center text-sm text-gray-400">
              Belum ada activity log.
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
        options={[15, 30, 50]}
      />
    </section>
  )
}
