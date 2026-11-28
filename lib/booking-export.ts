const TIME_ZONE = "Asia/Makassar";

export function parseDateOnly(value: string, endOfDay = false): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error("Format tanggal harus YYYY-MM-DD.");
  }

  const suffix = endOfDay ? "23:59:59.999" : "00:00:00.000";
  const date = new Date(`${value}T${suffix}+08:00`);

  if (Number.isNaN(date.getTime())) {
    throw new Error("Tanggal tidak valid.");
  }

  return date;
}

function dateParts(date: Date) {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  const parts = formatter.formatToParts(date);
  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "";

  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour") === "24" ? "00" : get("hour"),
    minute: get("minute"),
  };
}

export function formatDateWITA(date: Date | string | null | undefined): string {
  if (!date) return "-";
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return "-";
  const { year, month, day } = dateParts(parsed);
  return `${year}-${month}-${day}`;
}

export function formatDateTimeWITA(
  date: Date | string | null | undefined
): string {
  if (!date) return "-";
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return "-";
  const { year, month, day, hour, minute } = dateParts(parsed);
  return `${year}-${month}-${day} ${hour}:${minute}`;
}

export function formatTimeWITA(date: Date | string | null | undefined): string {
  if (!date) return "-";
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return "-";
  const { hour, minute } = dateParts(parsed);
  return `${hour}:${minute}`;
}

export function escapeCsv(value: unknown): string {
  const raw = value === null || value === undefined ? "" : String(value);
  return `"${raw.replace(/"/g, '""')}"`;
}

export function buildCsv(headers: string[], rows: unknown[][]): string {
  const lines = [
    headers.map(escapeCsv).join(";"),
    ...rows.map((row) => row.map(escapeCsv).join(";")),
  ];

  return "\uFEFF" + lines.join("\r\n");
}

export function buildExportFilename(
  startDate?: string | null,
  endDate?: string | null
): string {
  const range =
    startDate || endDate
      ? `${startDate || "start"}-${endDate || "end"}`
      : "all-dates";

  return `boeingbus-laporan-booking-${range}.csv`;
}
