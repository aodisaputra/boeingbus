const TICKET_STATUS: Record<string, { label: string; className: string }> = {
  ISSUED: {
    label: "Diterbitkan",
    className: "bg-green-100 text-green-700 border-green-200",
  },
  USED: {
    label: "Digunakan",
    className: "bg-orange-100 text-orange-700 border-orange-200",
  },
  EXPIRED: {
    label: "Kedaluwarsa",
    className: "bg-gray-100 text-gray-600 border-gray-200",
  },
}

const PAYMENT_STATUS: Record<string, { label: string; className: string }> = {
  UNPAID: {
    label: "Belum Dibayar",
    className: "bg-amber-100 text-amber-700 border-amber-200",
  },
  PAID: {
    label: "Lunas",
    className: "bg-green-100 text-green-700 border-green-200",
  },
  REFUNDED: {
    label: "Dana Dikembalikan",
    className: "bg-teal-100 text-teal-700 border-teal-200",
  },
}

function resolve(
  source: Record<string, { label: string; className: string }>,
  value?: string | null
) {
  return (
    (value && source[value]) || {
      label: value || "-",
      className: "bg-gray-100 text-gray-600 border-gray-200",
    }
  )
}

export function getTicketStatusMeta(value?: string | null) {
  return resolve(TICKET_STATUS, value)
}

export function getTicketPaymentStatusMeta(value?: string | null) {
  return resolve(PAYMENT_STATUS, value)
}
