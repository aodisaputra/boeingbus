"use client"

import { useMemo } from "react"
import { Armchair, Circle, DoorOpen, Lock } from "lucide-react"
import type { ScheduleSeatView } from "./SeatPicker"

export default function SeatMapReadOnly({
  seats,
  compact = false,
  highlightSeatIds = [],
}: {
  seats: ScheduleSeatView[]
  compact?: boolean
  highlightSeatIds?: string[]
}) {
  const highlighted = new Set(highlightSeatIds)
  const rows = useMemo(() => {
    const map = new Map<number, ScheduleSeatView[]>()
    for (const seat of seats) {
      if (seat.row <= 0) continue
      if (!map.has(seat.row)) map.set(seat.row, [])
      map.get(seat.row)!.push(seat)
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a - b)
      .map(([row, items]) => ({
        row,
        seats: items.sort((a, b) => a.column - b.column),
      }))
  }, [seats])

  const driver = seats.find((seat) => seat.kind === "DRIVER")

  return (
    <div className="w-full min-w-0 space-y-3">
      <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-wider text-gray-400">
        <span className="inline-flex items-center gap-1 rounded-lg border border-green-200 bg-green-50 px-2 py-1 text-green-700">
          <DoorOpen className="h-3 w-3" />
          Pintu Masuk
        </span>
        {driver && (
          <span className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-gray-100 px-2 py-1 text-gray-500">
            <Armchair className="h-3 w-3" />
            Supir
          </span>
        )}
      </div>

      <div className="rounded-2xl border border-gray-200 bg-gray-50 p-3">
        <div className="space-y-2">
          {rows.map(({ row, seats: rowSeats }, rowIndex) => (
            <div key={row}>
              {rowIndex === rows.length - 1 && (
                <div className="mb-1 flex items-center gap-1 text-[9px] font-semibold uppercase tracking-wider text-amber-600">
                  <DoorOpen className="h-3 w-3" /> Pintu Keluar
                </div>
              )}
            <div className={rowIndex === rows.length - 1 ? "grid grid-cols-5 items-center gap-1 sm:gap-1.5" : "grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_10px_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)] items-center gap-1 sm:grid-cols-[1fr_1fr_14px_1fr_1fr_1fr] sm:gap-1.5"}>
              {[1, 2].map((column) => {
                const seat = rowSeats.find((item) => item.column === column)
                return <SeatCell key={`${row}-${column}`} seat={seat} compact={compact} highlighted={Boolean(seat && highlighted.has(seat.id))} />
              })}
              {rowIndex !== rows.length - 1 && <div className="text-center text-[9px] text-gray-300">|</div>}
              {[3, 4, 5].map((column) => {
                const seat = rowSeats.find((item) => item.column === column)
                return <SeatCell key={`${row}-${column}`} seat={seat} compact={compact} highlighted={Boolean(seat && highlighted.has(seat.id))} />
              })}
            </div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-3 text-[10px] text-gray-500">
        {highlightSeatIds.length > 0 && (
          <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded border border-green-700 bg-green-700" /> Kursi booking</span>
        )}
        <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded border border-green-200 bg-white" /> Tersedia</span>
        <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded border border-amber-200 bg-amber-50" /> Terkunci</span>
        <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded border border-gray-300 bg-gray-200" /> Terisi</span>
      </div>
    </div>
  )
}

function SeatCell({
  seat,
  compact,
  highlighted = false,
}: {
  seat?: ScheduleSeatView
  compact?: boolean
  highlighted?: boolean
}) {
  if (!seat) {
    return <span className={compact ? "h-7" : "h-8"} />
  }

  const className = highlighted
    ? "border-green-700 bg-green-700 text-white"
    : seat.status === "BOOKED"
      ? "border-gray-300 bg-gray-200 text-gray-500"
      : seat.status === "LOCKED"
      ? "border-amber-200 bg-amber-50 text-amber-700"
      : "border-green-200 bg-white text-gray-700"

  return (
    <div
      className={`flex ${compact ? "h-7" : "h-8"} min-w-0 items-center justify-center gap-0.5 truncate rounded-lg border px-0.5 text-[8px] font-bold sm:text-[9px] ${className}`}
      title={`${seat.name} · ${seat.status}`}
    >
      {seat.status === "LOCKED" && <Lock className="h-2.5 w-2.5" />}
      {seat.name}
    </div>
  )
}
