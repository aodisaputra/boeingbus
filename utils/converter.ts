export function toIndDate(date: string | Date | null | undefined) {
	if(!date) return "-"
	const parsed = new Date(date).toLocaleDateString('id-ID', {
        weekday: 'long',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    })

    return parsed
}

export function toIndTime(date: string | Date | null | undefined) {
	if(!date) return "-"
	const parsed = new Date(date).toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "Asia/Makassar",
    })

    return parsed
}

export function formatWitaDateTime(date: string | Date | null | undefined) {
  if (!date) return "-"
  return new Date(date).toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Makassar",
  })
}
