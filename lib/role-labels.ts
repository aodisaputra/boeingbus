const ROLE_LABELS: Record<string, string> = {
  ADM: "Administrator",
  OPT: "Operator",
  STAFF: "Kernet",
}

export function getRoleLabel(code?: string | null, fallback?: string | null) {
  if (code && ROLE_LABELS[code]) return ROLE_LABELS[code]
  if (fallback === "Staff") return "Kernet"
  return fallback || code || "-"
}
