const WITA_TIME_ZONE = "Asia/Makassar";
const WITA_OFFSET = "+08:00";

export function dateKeyWITA(input: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: WITA_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(input);

  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";

  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function addDaysToDateKey(dateKey: string, days: number): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().slice(0, 10);
}

export function todayWITA(now: Date = new Date()): string {
  return dateKeyWITA(now);
}

export function tomorrowWITA(now: Date = new Date()): string {
  return addDaysToDateKey(todayWITA(now), 1);
}

export function startOfDayWITA(date: Date | string): Date {
  const key = dateKeyWITA(date instanceof Date ? date : new Date(date));
  return new Date(`${key}T00:00:00${WITA_OFFSET}`);
}

export function startOfTomorrowWITA(now: Date = new Date()): Date {
  return new Date(`${tomorrowWITA(now)}T00:00:00${WITA_OFFSET}`);
}

export function bookingCutoffAt(departureTime: Date | string): Date {
  return startOfDayWITA(departureTime);
}

export function isPastBookingCutoff(
  departureTime: Date | string,
  now: Date = new Date()
): boolean {
  return now.getTime() >= bookingCutoffAt(departureTime).getTime();
}
