"use client"

import { useMemo } from "react"
import { Armchair, Check, Clock3, DoorOpen, Lock, Circle } from "lucide-react"

export type ScheduleSeatView = {
  id: string
  name: string
  row: number
  column: number
  kind: "PASSENGER" | "DRIVER"
  status: "AVAILABLE" | "LOCKED" | "BOOKED"
  lockExpiresAt?: string | null
}

export default function SeatPicker({
  seats,
  selected,
  onToggle,
  disabled = false,
  maxSelectable,
}: {
  seats: ScheduleSeatView[]
  selected: string[]
  onToggle: (seatId: string) => void
  disabled?: boolean
  maxSelectable?: number
}) {
  const rows = useMemo(() => {
    const map = new Map<number, ScheduleSeatView[]>()
    for (const seat of seats) {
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
  const selectedSet = new Set(selected)

  const seatClass = (seat: ScheduleSeatView) => {
    if (seat.kind === "DRIVER") {
      return "border-gray-300 bg-gray-200 text-gray-500"
    }
    if (selectedSet.has(seat.id)) {
      return "border-green-700 bg-green-700 text-white shadow-md shadow-green-700/20"
    }
    if (seat.status === "BOOKED") {
      return "border-gray-200 bg-gray-200 text-gray-400 cursor-not-allowed"
    }
    if (seat.status === "LOCKED") {
      return "border-amber-200 bg-amber-50 text-amber-600 cursor-not-allowed"
    }
    return "border-green-200 bg-white text-gray-700 hover:border-green-500 hover:bg-green-50"
  }

  const canSelect = (seat: ScheduleSeatView) => {
    if (disabled || seat.kind === "DRIVER" || seat.status !== "AVAILABLE") return false
    if (!selectedSet.has(seat.id) && maxSelectable !== undefined) {
      return selected.length < maxSelectable
    }
    return true
  }

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-3 shadow-sm sm:p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-gray-900">Pilih Kursi</p>
          <p className="text-xs text-gray-500">
            Klik kursi yang tersedia. Jumlah penumpang mengikuti kursi yang dipilih.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[9px] font-medium text-gray-500 sm:text-[10px]">
          <span className="flex items-center gap-1"><span className="h-3 w-3 rounded border border-green-200 bg-white" /> Tersedia</span>
          <span className="flex items-center gap-1"><span className="h-3 w-3 rounded border border-green-700 bg-green-700" /> Dipilih</span>
          <span className="flex items-center gap-1"><span className="h-3 w-3 rounded border border-amber-200 bg-amber-50" /> Dikunci</span>
          <span className="flex items-center gap-1"><span className="h-3 w-3 rounded border border-gray-200 bg-gray-200" /> Terisi</span>
        </div>
      </div>

      <div className="w-full">
        <div className="mx-auto w-full max-w-md rounded-3xl border-2 border-gray-300 bg-gray-50 p-2.5 sm:p-4">
          <div className="mb-4 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 rounded-lg border border-green-200 bg-green-50 px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-green-700">
              <DoorOpen className="h-3.5 w-3.5" />
              Pintu Masuk
            </span>
            {driver && (
              <span className="inline-flex items-center gap-1 rounded-lg border border-gray-300 bg-gray-200 px-2.5 py-1.5 text-[10px] font-semibold text-gray-500">
                <Armchair className="h-3.5 w-3.5" />
                Supir
              </span>
            )}
          </div>

          <div className="space-y-2">
            {rows
              .filter(({ row }) => row > 0)
              .map(({ row, seats: rowSeats }, rowIndex, visibleRows) => {
                const isLastRow = rowIndex === visibleRows.length - 1
                return (
                <div key={`row-wrap-${row}`}>
                  {isLastRow && (
                    <div className="mb-1 flex items-center gap-1 pl-1 text-[9px] font-semibold uppercase tracking-wider text-amber-600">
                      <DoorOpen className="h-3 w-3" />
                      Pintu Keluar
                    </div>
                  )}
                  <div
                  key={row}
                  className={isLastRow ? "grid grid-cols-5 items-center gap-1 sm:gap-1.5" : "grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_12px_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)] items-center gap-1 sm:grid-cols-[1fr_1fr_18px_1fr_1fr_1fr] sm:gap-1.5"}
                >
                  <span className="col-span-full mb-0.5 text-[9px] font-semibold uppercase tracking-wider text-gray-400">
                    Baris {String.fromCharCode(64 + Math.min(26, row))}
                  </span>
                  {isLastRow ? [1, 2, 3, 4, 5].map((column) => {
                    const seat = rowSeats.find((item) => item.column === column)
                    if (!seat) {
                      return <span key={column} className="h-8 w-full sm:h-9" />
                    }
                    const isSelected = selectedSet.has(seat.id)
                    return (
                      <button
                        key={seat.id}
                        type="button"
                        disabled={!canSelect(seat)}
                        onClick={() => onToggle(seat.id)}
                        title={`${seat.name} · ${seat.status}`}
                        className={`flex h-8 min-w-0 w-full items-center justify-center gap-0.5 rounded-lg border px-0.5 text-[9px] font-bold transition sm:h-9 sm:text-[10px] ${seatClass(seat)}`}
                      >
                        {isSelected ? <Check className="h-3 w-3" /> : seat.status === "LOCKED" ? <Clock3 className="h-3 w-3" /> : seat.status === "BOOKED" ? <Lock className="h-3 w-3" /> : null}
                        {seat.name}
                      </button>
                    )
                  }) : [1, 2].map((column) => {
                    const seat = rowSeats.find((item) => item.column === column)
                    if (!seat) {
                      return <span key={column} className="h-8 w-full sm:h-9" />
                    }
                    const isSelected = selectedSet.has(seat.id)
                    return (
                      <button
                        key={seat.id}
                        type="button"
                        disabled={!canSelect(seat)}
                        onClick={() => onToggle(seat.id)}
                        title={`${seat.name} · ${seat.status}`}
                        className={`flex h-8 min-w-0 w-full items-center justify-center gap-0.5 rounded-lg border px-0.5 text-[9px] font-bold transition sm:h-9 sm:text-[10px] ${seatClass(seat)}`}
                      >
                        {isSelected ? <Check className="h-3 w-3" /> : seat.status === "LOCKED" ? <Clock3 className="h-3 w-3" /> : seat.status === "BOOKED" ? <Lock className="h-3 w-3" /> : null}
                        {seat.name}
                      </button>
                    )
                  })}
                  {!isLastRow && (
                    <div className="flex h-8 items-center justify-center text-[9px] text-gray-300 sm:h-9">|</div>
                  )}
                  {!isLastRow && [3, 4, 5].map((column) => {
                    const seat = rowSeats.find((item) => item.column === column)
                    if (!seat) {
                      return <span key={column} className="h-8 w-full sm:h-9" />
                    }
                    const isSelected = selectedSet.has(seat.id)
                    return (
                      <button
                        key={seat.id}
                        type="button"
                        disabled={!canSelect(seat)}
                        onClick={() => onToggle(seat.id)}
                        title={`${seat.name} · ${seat.status}`}
                        className={`flex h-8 min-w-0 w-full items-center justify-center gap-0.5 rounded-lg border px-0.5 text-[9px] font-bold transition sm:h-9 sm:text-[10px] ${seatClass(seat)}`}
                      >
                        {isSelected ? <Check className="h-3 w-3" /> : seat.status === "LOCKED" ? <Clock3 className="h-3 w-3" /> : seat.status === "BOOKED" ? <Lock className="h-3 w-3" /> : null}
                        {seat.name}
                      </button>
                    )
                  })}
                  </div>
                </div>
                )
              })}
          </div>
        </div>
      </div>

      {selected.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-green-200 bg-green-50 px-3 py-2 text-xs text-green-900">
          <span className="font-semibold">Kursi dipilih:</span>
          {selected.map((seatId) => {
            const seat = seats.find((item) => item.id === seatId)
            return seat ? (
              <span key={seatId} className="rounded-full bg-green-700 px-2 py-0.5 font-bold text-white">
                {seat.name}
              </span>
            ) : null
          })}
        </div>
      )}
    </div>
  )
}
