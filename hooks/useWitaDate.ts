"use client"

import { useEffect, useState } from "react"
import { tomorrowWITA } from "@/lib/wita-date"

export function useMinBookingDate() {
  const [minDate, setMinDate] = useState<Date | null>(null)

  useEffect(() => {
    setMinDate(new Date(`${tomorrowWITA()}T00:00:00+08:00`))
  }, [])

  return minDate
}
