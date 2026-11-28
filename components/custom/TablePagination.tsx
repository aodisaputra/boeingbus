"use client"

import Pagination from "./Pagination"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shadcn/select"

export default function TablePagination({
  currentPage,
  totalPages,
  limit,
  onPageChange,
  onLimitChange,
  options = [10, 25, 50],
}: {
  currentPage: number
  totalPages: number
  limit: number
  onPageChange: (page: number) => void
  onLimitChange: (limit: number) => void
  options?: number[]
}) {
  const safeLimit = Number.isFinite(limit) && limit > 0 ? limit : options[0]
  const safeTotalPages =
    Number.isFinite(totalPages) && totalPages > 0 ? Math.floor(totalPages) : 1

  return (
    <div className="mt-4 flex flex-col gap-3 border-t border-gray-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-2 text-xs text-gray-500">
        <span>Tampilkan</span>
        <Select value={String(safeLimit)} onValueChange={(value) => onLimitChange(Number(value))}>
          <SelectTrigger className="h-9 w-20"><SelectValue /></SelectTrigger>
          <SelectContent>
            {options.map((option) => (
              <SelectItem key={option} value={String(option)}>{option}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span>per halaman</span>
      </div>
      <Pagination currentPage={currentPage} totalPages={safeTotalPages} onPageChange={onPageChange} />
    </div>
  )
}
