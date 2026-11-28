const NATIONAL_MOBILE_PATTERN = /^8\d{8,11}$/;

export const INDONESIAN_PHONE_ERROR =
  "Nomor WhatsApp harus menggunakan format Indonesia, misalnya 0812xxxxxxx atau +62812xxxxxxx.";

export function normalizeIndonesianPhone(
  value: string | null | undefined
): string | null {
  const raw = String(value ?? "").trim();
  if (!raw) return null;

  let digits = raw.replace(/\D/g, "");
  if (!digits) return null;

  if (digits.startsWith("0")) {
    digits = `62${digits.slice(1)}`;
  } else if (digits.startsWith("8")) {
    digits = `62${digits}`;
  }

  if (!digits.startsWith("62")) return null;

  const national = digits.slice(2);
  if (!NATIONAL_MOBILE_PATTERN.test(national)) return null;

  return `+62${national}`;
}

export function isValidIndonesianPhone(value: string | null | undefined): boolean {
  return normalizeIndonesianPhone(value) !== null;
}

function groupNationalDigits(national: string): string {
  const parts: string[] = []
  if (national.length > 0) parts.push(national.slice(0, 3))
  if (national.length > 3) parts.push(national.slice(3, 7))
  if (national.length > 7) parts.push(national.slice(7))
  return parts.join("-")
}

export function formatIndonesianPhoneDisplay(
  value: string | null | undefined
): string {
  const normalized = normalizeIndonesianPhone(value)
  if (!normalized) return "-"
  return `+62-${groupNationalDigits(normalized.slice(3))}`
}

export function formatIndonesianPhoneInput(value: string): string {
  const digits = value.replace(/\D/g, "")
  if (!digits) return ""

  let national = digits
  if (national.startsWith("0")) national = national.slice(1)
  else if (national.startsWith("62")) national = national.slice(2)
  else if (national.startsWith("8")) national = national

  if (!national.startsWith("8")) {
    return value.startsWith("+62") ? `+62-${groupNationalDigits(national)}` : value
  }

  return `+62-${groupNationalDigits(national)}`
}
