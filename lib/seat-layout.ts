export type SeatKindValue = "PASSENGER" | "DRIVER"

export type SeatLayoutInput = {
  name: string
  row: number
  column: number
  kind: SeatKindValue
}

export const AISLE_COLUMN = 3

export function rowLabel(row: number): string {
  if (row <= 0) return "D"
  let value = row
  let label = ""
  while (value > 0) {
    const remainder = (value - 1) % 26
    label = String.fromCharCode(65 + remainder) + label
    value = Math.floor((value - 1) / 26)
  }
  return label
}

function normalColumns(count: number): number[] {
  return [1, 2, 4, 5].slice(0, Math.max(0, Math.min(4, count)))
}

function backColumns(count: number): number[] {
  return [1, 2, 3, 4, 5].slice(0, Math.max(0, Math.min(5, count)))
}

export function generateDefaultSeatLayout(capacity: number): SeatLayoutInput[] {
  const seats: SeatLayoutInput[] = [
    { name: "DRIVER", row: 0, column: AISLE_COLUMN, kind: "DRIVER" },
  ]

  const total = Math.max(0, Math.floor(capacity))
  if (total === 0) return seats

  if (total <= 5) {
    for (const column of backColumns(total)) {
      seats.push({
        name: `A${column}`,
        row: 1,
        column,
        kind: "PASSENGER",
      })
    }
    return seats
  }

  const backCount = 5
  const normalTotal = total - backCount
  const fullRows = Math.floor(normalTotal / 4)
  const remainder = normalTotal % 4

  let row = 1

  for (let index = 0; index < fullRows; index += 1) {
    for (const column of normalColumns(4)) {
      seats.push({
        name: `${rowLabel(row)}${column}`,
        row,
        column,
        kind: "PASSENGER",
      })
    }
    row += 1
  }

  if (remainder > 0) {
    for (const column of normalColumns(remainder)) {
      seats.push({
        name: `${rowLabel(row)}${column}`,
        row,
        column,
        kind: "PASSENGER",
      })
    }
    row += 1
  }

  for (const column of backColumns(backCount)) {
    seats.push({
      name: `${rowLabel(row)}${column}`,
      row,
      column,
      kind: "PASSENGER",
    })
  }

  return seats
}

export function normalizeSeatLayout(
  input: Partial<SeatLayoutInput>[],
  capacity?: number
): { seats: SeatLayoutInput[]; passengerCount: number } {
  const seats: SeatLayoutInput[] = []
  const seenNames = new Set<string>()
  const seenPositions = new Set<string>()
  let driverCount = 0

  for (const item of input) {
    const row = Number(item.row)
    const column = Number(item.column)
    const kind: SeatKindValue = item.kind === "DRIVER" ? "DRIVER" : "PASSENGER"

    if (!Number.isInteger(row) || !Number.isInteger(column) || row < 0 || column < 1) {
      continue
    }

    if (kind === "DRIVER") {
      if (driverCount > 0) continue
      driverCount += 1
      seenPositions.add(`0-${column}`)
      seats.push({ name: "DRIVER", row: 0, column, kind })
      continue
    }

    const name =
      String(item.name || "").trim().toUpperCase() ||
      `${rowLabel(row)}${column}`

    if (seenNames.has(name)) continue
    const position = `${row}-${column}`
    if (seenPositions.has(position)) continue

    seenNames.add(name)
    seenPositions.add(position)
    seats.push({ name, row, column, kind })
  }

  if (seats.length === 0) {
    return {
      seats: generateDefaultSeatLayout(capacity || 40),
      passengerCount: Math.max(0, capacity || 40),
    }
  }

  const passengerCount = seats.filter((seat) => seat.kind === "PASSENGER").length

  return { seats, passengerCount }
}
