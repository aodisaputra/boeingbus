export function normalizeWhatsAppNumber(
  phoneNumber?: string | null
): string | null {
  if (!phoneNumber) return null;

  const digits = phoneNumber.replace(/\D/g, "");
  if (!digits) return null;

  if (digits.startsWith("62")) return digits;
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  if (digits.startsWith("8")) return `62${digits}`;

  return digits;
}

export function buildWhatsAppUrl(
  phoneNumber: string | null | undefined,
  message: string
): string | null {
  const normalized = normalizeWhatsAppNumber(phoneNumber);
  if (!normalized) return null;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

export function formatWhatsAppDisplay(
  phoneNumber?: string | null
): string | null {
  const normalized = normalizeWhatsAppNumber(phoneNumber);
  if (!normalized) return null;
  return `+${normalized}`;
}
