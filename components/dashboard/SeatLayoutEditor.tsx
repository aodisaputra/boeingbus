"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import {
  DndContext,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core"
import {
  Armchair,
  DoorOpen,
  GripVertical,
  Loader2,
  Plus,
  RotateCcw,
  Save,
  Circle,
  Trash2,
  X,
} from "lucide-react"
import { toast } from "sonner"
import api from "@/lib/axios"
import { Dialog } from "@/components"
import {
  generateDefaultSeatLayout,
  rowLabel,
  type SeatLayoutInput,
} from "@/lib/seat-layout"

type DraftSeat = SeatLayoutInput & { uid: string }

const CELL_COLUMNS = [1, 2, "aisle", 3, 4, 5] as const
const INPUT =
  "w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:border-green-600"

function makeUid() {
  return Math.random().toString(36).slice(2)
}

function reorderNames(seats: DraftSeat[]): DraftSeat[] {
  const positions = new Set<string>()
  return seats
    .filter((seat) => {
      if (seat.kind === "DRIVER") return true
      const key = `${seat.row}-${seat.column}`
      if (positions.has(key)) return false
      positions.add(key)
      return true
    })
    .map((seat) => {
      if (seat.kind === "DRIVER") {
        return { ...seat, name: "DRIVER", row: 0, column: 3 }
      }
      return {
        ...seat,
        name: `${rowLabel(seat.row)}${seat.column}`,
      }
    })
}

function SeatsCanvas({ rows }: { rows: number }) {
  const ref = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const parent = canvas.parentElement
    if (!parent) return
    const width = parent.clientWidth
    const height = Math.max(300, 120 + rows * 58)
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    ctx.clearRect(0, 0, width, height)
    ctx.fillStyle = "rgba(240, 253, 244, 0.75)"
    ctx.strokeStyle = "rgba(22, 101, 52, 0.22)"
    ctx.lineWidth = 2
    const radius = 28
    ctx.beginPath()
    ctx.roundRect(8, 8, width - 16, height - 16, radius)
    ctx.fill()
    ctx.stroke()
    ctx.strokeStyle = "rgba(148, 163, 184, 0.35)"
    ctx.setLineDash([6, 6])
    ctx.beginPath()
    ctx.moveTo(width * 0.5, 80)
    ctx.lineTo(width * 0.5, height - 24)
    ctx.stroke()
    ctx.setLineDash([])
  }, [rows])

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full opacity-60"
    />
  )
}

function DraggableSeat({
  seat,
  onRemove,
}: {
  seat: DraftSeat
  onRemove: (uid: string) => void
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: seat.uid,
  })

  const style = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` }
    : undefined

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`group relative flex h-9 w-full touch-none items-center justify-center gap-0.5 rounded-lg border border-green-200 bg-white text-[9px] font-bold text-gray-700 shadow-sm sm:h-10 sm:gap-1 sm:text-[10px] ${
        isDragging ? "z-50 opacity-80 ring-2 ring-green-500" : ""
      }`}
      {...listeners}
      {...attributes}
    >
      <GripVertical className="h-3 w-3 text-gray-300" />
      {seat.name}
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation()
          onRemove(seat.uid)
        }}
        onPointerDown={(event) => event.stopPropagation()}
        className="absolute -right-1.5 -top-1.5 hidden h-4 w-4 items-center justify-center rounded-full bg-red-500 text-white group-hover:flex"
        aria-label={`Hapus kursi ${seat.name}`}
      >
        <X className="h-2.5 w-2.5" />
      </button>
    </div>
  )
}

function DroppableCell({
  row,
  column,
  seat,
  onAdd,
  onRemove,
}: {
  row: number
  column: number
  seat?: DraftSeat
  onAdd: (row: number, column: number) => void
  onRemove: (uid: string) => void
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `cell:${row}:${column}`,
  })

  return (
    <div
      ref={setNodeRef}
      onClick={() => {
        if (!seat) onAdd(row, column)
      }}
      className={`flex h-9 items-center justify-center rounded-lg border border-dashed sm:h-10 ${
        isOver
          ? "border-green-500 bg-green-50"
          : seat
          ? "border-transparent"
          : "cursor-pointer border-gray-200 bg-white/50 hover:border-green-300 hover:bg-green-50/50"
      }`}
      title={seat ? seat.name : `Tambah kursi baris ${row} kolom ${column}`}
    >
      {seat ? (
        <DraggableSeat seat={seat} onRemove={onRemove} />
      ) : (
        <Plus className="h-3 w-3 text-gray-300" />
      )}
    </div>
  )
}

export default function SeatLayoutEditor({
  open,
  bus,
  onClose,
  onSaved,
  embedded = false,
}: {
  open: boolean
  bus: { id: string; name: string; seat_capacity: number } | null
  onClose: () => void
  onSaved: () => void
  embedded?: boolean
}) {
  const [seats, setSeats] = useState<DraftSeat[]>([])
  const [capacity, setCapacity] = useState(40)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } })
  )

  useEffect(() => {
    if (!open || !bus) return
    setLoading(true)
    setCapacity(bus.seat_capacity || 40)
    api
      .get<{ data: { seats: SeatLayoutInput[] } }>(`/api/buses/${bus.id}/seats`)
      .then((response) => {
        setSeats(
          (response.data?.data?.seats || []).map((seat) => ({
            ...seat,
            uid: makeUid(),
          }))
        )
      })
      .catch(() => toast.error("Gagal memuat layout kursi."))
      .finally(() => setLoading(false))
  }, [open, bus])

  const passengerSeats = seats.filter((seat) => seat.kind === "PASSENGER")
  const maxRow = useMemo(
    () => Math.max(1, ...passengerSeats.map((seat) => seat.row)),
    [passengerSeats]
  )
  const driver = seats.find((seat) => seat.kind === "DRIVER")

  function setLayout(layout: SeatLayoutInput[]) {
    setSeats(layout.map((seat) => ({ ...seat, uid: makeUid() })))
  }

  function generate() {
    setLayout(generateDefaultSeatLayout(capacity))
  }

  function addSeat(row: number, column: number) {
    if (seats.some((seat) => seat.row === row && seat.column === column)) return
    setSeats((current) =>
      reorderNames([
        ...current,
        {
          uid: makeUid(),
          name: "",
          row,
          column,
          kind: "PASSENGER",
        },
      ])
    )
  }

  function removeSeat(uid: string) {
    setSeats((current) => {
      const seat = current.find((item) => item.uid === uid)
      if (!seat || seat.kind === "DRIVER") return current
      return current.filter((item) => item.uid !== uid)
    })
  }

  function addRow() {
    const nextRow = maxRow + 1
    const added: DraftSeat[] = [1, 2, 4, 5].map((column) => ({
      uid: makeUid(),
      name: `${rowLabel(nextRow)}${column}`,
      row: nextRow,
      column,
      kind: "PASSENGER",
    }))
    setSeats((current) => reorderNames([...current, ...added]))
  }

  function removeLastRow() {
    if (maxRow <= 1) return
    setSeats((current) =>
      current.filter((seat) => seat.kind === "DRIVER" || seat.row !== maxRow)
    )
  }

  function onDragEnd(event: DragEndEvent) {
    const { active, over } = event
    if (!over || typeof over.id !== "string" || !over.id.startsWith("cell:")) return
    const [, rowValue, columnValue] = over.id.split(":")
    const row = Number(rowValue)
    const column = Number(columnValue)

    setSeats((current) => {
      const dragged = current.find((seat) => seat.uid === active.id)
      if (!dragged || dragged.kind === "DRIVER") return current

      const occupant = current.find(
        (seat) =>
          seat.kind === "PASSENGER" &&
          seat.row === row &&
          seat.column === column &&
          seat.uid !== dragged.uid
      )

      const next = current.map((seat) => {
        if (seat.uid === dragged.uid) {
          if (occupant) {
            return { ...seat, row: occupant.row, column: occupant.column }
          }
          return { ...seat, row, column }
        }
        if (occupant && seat.uid === occupant.uid) {
          return { ...seat, row: dragged.row, column: dragged.column }
        }
        return seat
      })

      return reorderNames(next)
    })
  }

  async function save() {
    if (!bus) return
    if (passengerSeats.length < 1) {
      toast.error("Tambahkan minimal satu kursi penumpang.")
      return
    }

    setSaving(true)
    try {
      const payload = {
        seats: seats.map((seat) => ({
          name: seat.name,
          row: seat.row,
          column: seat.column,
          kind: seat.kind,
        })),
      }
      await api.put(`/api/buses/${bus.id}/seats`, payload)
      toast.success("Layout kursi berhasil disimpan.")
      onSaved()
      onClose()
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Gagal menyimpan layout kursi.")
    } finally {
      setSaving(false)
    }
  }

  const content = (
      <div className="space-y-4">
        <div className="flex flex-wrap items-end gap-2 rounded-xl border border-gray-200 bg-gray-50 p-3">
          <label className="space-y-1 text-xs font-medium text-gray-600">
            Kapasitas template
            <input
              type="number"
              min={1}
              value={capacity}
              onChange={(event) => setCapacity(Number(event.target.value))}
              className={INPUT + " w-32"}
            />
          </label>
          <button
            type="button"
            onClick={generate}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 text-xs font-semibold text-gray-700 hover:bg-gray-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Generate Template
          </button>
          <button
            type="button"
            onClick={addRow}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 text-xs font-semibold text-gray-700 hover:bg-gray-50"
          >
            <Plus className="h-3.5 w-3.5" />
            Tambah Baris
          </button>
          <button
            type="button"
            onClick={removeLastRow}
            disabled={maxRow <= 1}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-40"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Hapus Baris Akhir
          </button>
          <span className="ml-auto text-[11px] text-gray-500">
            Drag kursi ke sel lain. Klik sel kosong untuk menambah kursi.
          </span>
        </div>

        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-green-700" />
          </div>
        ) : (
          <div className="relative overflow-hidden rounded-2xl border border-gray-200 bg-gray-50 p-2.5 sm:p-4">
            <SeatsCanvas rows={maxRow} />
            <div className="relative">
              <div className="mb-4 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 rounded-lg border border-green-200 bg-green-50 px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-green-700">
                  <DoorOpen className="h-3.5 w-3.5" />
                  Pintu Masuk
                </span>
                <div className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-gray-200 px-3 py-1.5 text-[10px] font-semibold text-gray-500">
                  <Armchair className="h-3.5 w-3.5" />
                  {driver?.name || "DRIVER"}
                </div>
              </div>

              <DndContext sensors={sensors} onDragEnd={onDragEnd}>
                <div className="space-y-3">
                  {Array.from({ length: maxRow }, (_, index) => index + 1).map((row) => (
                    <div key={row}>
                      {row === maxRow && maxRow > 1 && (
                        <div className="mb-1 flex items-center gap-1 text-[9px] font-semibold uppercase tracking-wider text-amber-600">
                          <DoorOpen className="h-3 w-3" /> Pintu Keluar
                        </div>
                      )}
                      <p className="mb-1 text-[9px] font-semibold uppercase tracking-wider text-gray-400">
                        Baris {rowLabel(row)}
                      </p>
                      <div className={row === maxRow ? "grid grid-cols-5 items-center gap-1 sm:gap-1.5" : "grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_12px_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)] items-center gap-1 sm:grid-cols-[1fr_1fr_28px_1fr_1fr_1fr] sm:gap-1.5"}>
                        {(row === maxRow ? ([1, 2, 3, 4, 5] as const) : CELL_COLUMNS).map((column) => {
                          if (column === "aisle") {
                            return (
                              <div
                                key={`aisle-${row}`}
                                className="flex h-9 items-center justify-center text-[9px] text-gray-300 sm:h-10"
                              >
                                |
                              </div>
                            )
                          }
                          const seat = seats.find(
                            (item) =>
                              item.kind === "PASSENGER" &&
                              item.row === row &&
                              item.column === column
                          )
                          return (
                            <DroppableCell
                              key={`${row}-${column}`}
                              row={row}
                              column={column}
                              seat={seat}
                              onAdd={addSeat}
                              onRemove={removeSeat}
                            />
                          )
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </DndContext>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-gray-500">
            Total kursi penumpang: <b>{passengerSeats.length}</b>. Kursi supir tidak dihitung.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-gray-200 px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-50"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={save}
              disabled={saving || loading}
              className="inline-flex items-center gap-1.5 rounded-xl bg-green-700 px-4 py-2 text-xs font-semibold text-white hover:bg-green-800 disabled:opacity-50"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              Simpan Layout
            </button>
          </div>
        </div>
      </div>
  )

  if (embedded) return content

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Atur Kursi Bus"
      subtitle={bus ? `${bus.name} · ${passengerSeats.length} kursi penumpang` : ""}
      maxWidth="2xl"
      busy={saving || loading}
      busyLabel={saving ? "Menyimpan layout kursi..." : "Memuat layout kursi..."}
    >
      {content}
    </Dialog>
  )
}
