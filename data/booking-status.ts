export const BOOKING_STATUS_LABELS: Record<string, string> = {
  WAITING: "Menunggu Konfirmasi",
  CONFIRMED: "Terkonfirmasi",
  PENDING: "Menunggu Pembayaran",
  PAID: "Lunas",
  CANCELLED: "Dibatalkan",
  REFUNDED: "Dana Dikembalikan",
};

export const BOOKING_STATUS_BADGE_CLASSES: Record<string, string> = {
  WAITING: "bg-amber-100 text-amber-700 border-amber-200",
  CONFIRMED: "bg-cyan-100 text-cyan-700 border-cyan-200",
  PENDING: "bg-orange-100 text-orange-700 border-orange-200",
  PAID: "bg-green-100 text-green-700 border-green-200",
  CANCELLED: "bg-red-100 text-red-700 border-red-200",
  REFUNDED: "bg-teal-100 text-teal-700 border-teal-200",
};

export const BOOKING_STATUS_DOT_CLASSES: Record<string, string> = {
  WAITING: "bg-amber-400",
  CONFIRMED: "bg-cyan-500",
  PENDING: "bg-orange-500",
  PAID: "bg-green-500",
  CANCELLED: "bg-red-500",
  REFUNDED: "bg-teal-500",
};

export const BOOKING_STATUS_FILTERS = [
  { value: "", label: "Semua" },
  { value: "WAITING", label: "Menunggu Konfirmasi" },
  { value: "CONFIRMED", label: "Terkonfirmasi" },
  { value: "PENDING", label: "Menunggu Pembayaran" },
  { value: "PAID", label: "Lunas" },
  { value: "CANCELLED", label: "Dibatalkan" },
  { value: "REFUNDED", label: "Dana Dikembalikan" },
] as const;

export function getBookingStatusLabel(status?: string | null): string {
  if (!status) return "-";
  return BOOKING_STATUS_LABELS[status] ?? status;
}

export function getBookingStatusBadgeClass(status?: string | null): string {
  if (!status) return "bg-gray-100 text-gray-500 border-gray-200";
  return (
    BOOKING_STATUS_BADGE_CLASSES[status] ??
    "bg-gray-100 text-gray-500 border-gray-200"
  );
}

export function getBookingStatusDotClass(status?: string | null): string {
  if (!status) return "bg-gray-400";
  return BOOKING_STATUS_DOT_CLASSES[status] ?? "bg-gray-400";
}
