export type BookingReasonOption = {
  code: string;
  label: string;
  requiresNote?: boolean;
};

export const SYSTEM_REASON_CODES = {
  WAITING_OPERATOR_CONFIRMATION: "WAITING_OPERATOR_CONFIRMATION",
  PAYMENT_TIMEOUT: "PAYMENT_TIMEOUT",
  GATEWAY_CANCELLED: "GATEWAY_CANCELLED",
  SEAT_UNAVAILABLE: "SEAT_UNAVAILABLE",
  LATE_PAYMENT: "LATE_PAYMENT",
} as const;

export const PENDING_REASONS: BookingReasonOption[] = [
  { code: "WAITING_MIDTRANS_PAYMENT", label: "Menunggu pembayaran QRIS Midtrans" },
  { code: "WAITING_QRIS_STATIC_PAYMENT", label: "Menunggu pembayaran QRIS statis" },
  { code: "WAITING_BANK_TRANSFER_PAYMENT", label: "Menunggu pembayaran transfer bank" },
  { code: "WAITING_CASH_PAYMENT", label: "Menunggu pembayaran tunai" },
  { code: "WAITING_PAYMENT_VERIFICATION", label: "Menunggu verifikasi bukti pembayaran" },
  { code: "OTHER", label: "Lainnya", requiresNote: true },
];

export const CANCELLED_REASONS: BookingReasonOption[] = [
  { code: "CUSTOMER_CANCELLED", label: "Dibatalkan pemesan" },
  { code: "OPERATOR_CANCELLED", label: "Dibatalkan operator" },
  { code: "SCHEDULE_CANCELLED", label: "Jadwal dibatalkan" },
  { code: "SEAT_UNAVAILABLE", label: "Kursi tidak tersedia" },
  { code: "DUPLICATE_BOOKING", label: "Booking duplikat" },
  { code: "NO_SHOW", label: "Penumpang tidak hadir" },
  { code: "OTHER", label: "Lainnya", requiresNote: true },
];

export const REFUND_REASONS: BookingReasonOption[] = [
  { code: "CUSTOMER_REQUEST", label: "Permintaan pemesan" },
  { code: "OPERATOR_CANCELLED", label: "Pembatalan oleh operator" },
  { code: "SCHEDULE_CANCELLED", label: "Jadwal dibatalkan" },
  { code: "SEAT_UNAVAILABLE", label: "Kursi tidak tersedia" },
  { code: "DUPLICATE_PAYMENT", label: "Pembayaran ganda" },
  { code: "OVERPAYMENT", label: "Kelebihan pembayaran" },
  { code: "OTHER", label: "Lainnya", requiresNote: true },
];

const ALL_REASONS = [
  ...PENDING_REASONS,
  ...CANCELLED_REASONS,
  ...REFUND_REASONS,
  { code: SYSTEM_REASON_CODES.WAITING_OPERATOR_CONFIRMATION, label: "Menunggu konfirmasi operator" },
  { code: SYSTEM_REASON_CODES.PAYMENT_TIMEOUT, label: "Batas waktu pembayaran habis" },
  { code: SYSTEM_REASON_CODES.GATEWAY_CANCELLED, label: "Dibatalkan oleh payment gateway" },
  { code: SYSTEM_REASON_CODES.SEAT_UNAVAILABLE, label: "Kursi tidak tersedia" },
  { code: SYSTEM_REASON_CODES.LATE_PAYMENT, label: "Pembayaran diterima setelah batas waktu" },
  { code: "REFUND_GATEWAY_CONFIRMED", label: "Refund dikonfirmasi payment gateway" },
];

const REASON_LABELS = new Map<string, string>(
  ALL_REASONS.map((reason) => [reason.code, reason.label])
);

export function getReasonLabel(code?: string | null): string | null {
  if (!code) return null;
  return REASON_LABELS.get(code) ?? code;
}

export function getReasonOptions(status: string): BookingReasonOption[] {
  if (status === "PENDING") return PENDING_REASONS;
  if (status === "CANCELLED") return CANCELLED_REASONS;
  if (status === "REFUNDED") {
    return REFUND_REASONS;
  }
  return [];
}

export function validateReasonForStatus(
  status: string,
  reasonCode?: string | null,
  reasonNote?: string | null
): { valid: boolean; message?: string } {
  const options = getReasonOptions(status);
  if (options.length === 0) return { valid: true };

  if (!reasonCode) {
    return { valid: false, message: "Kategori alasan wajib dipilih." };
  }

  const option = options.find((item) => item.code === reasonCode);
  if (!option) {
    return { valid: false, message: "Kategori alasan tidak valid untuk status ini." };
  }

  if (option.requiresNote && !reasonNote?.trim()) {
    return { valid: false, message: "Catatan alasan wajib diisi untuk kategori Lainnya." };
  }

  return { valid: true };
}
