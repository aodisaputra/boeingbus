"use client"

import { useState } from "react"
import { Calendar as CalendarIcon, Clock3 } from "lucide-react"
import { Calendar } from "@/components/shadcn/calendar"
import { Button } from "@/components/shadcn/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/shadcn/popover"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shadcn/select"
import { dateKeyWITA, startOfTomorrowWITA } from "@/lib/wita-date"

const HOURS = Array.from({ length: 24 }, (_, index) => String(index).padStart(2, "0"))
const MINUTES = Array.from({ length: 60 }, (_, index) => String(index).padStart(2, "0"))

export default function DateTimePicker({
  value,
  onChange,
  placeholder = "Pilih tanggal & waktu",
  minDate,
}: {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  minDate?: Date
}) {
  const [open, setOpen] = useState(false)
  const datePart = value ? value.slice(0, 10) : ""
  const timePart = value ? value.slice(11, 16) : "08:00"
  const [hour, minute] = timePart.split(":")
  const selected = datePart ? new Date(`${datePart}T12:00:00+08:00`) : undefined
  const minimumDate = minDate || startOfTomorrowWITA()

  const update = (date: string, nextHour: string, nextMinute: string) => {
    if (!date || !nextHour || !nextMinute) return
    onChange(`${date}T${nextHour}:${nextMinute}`)
  }

  const activeDate = () => datePart || dateKeyWITA(new Date())

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" className="w-full justify-start gap-2 font-normal">
          <CalendarIcon className="h-4 w-4 text-green-700" />
          <span className="truncate">
            {datePart
              ? `${selected?.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" })} · ${timePart} WITA`
              : placeholder}
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-2" align="start">
        <Calendar
          mode="single"
          selected={selected}
          onSelect={(date) => {
            if (!date) return
            update(dateKeyWITA(date), hour || "08", minute || "00")
          }}
          disabled={{ before: minimumDate }}
          numberOfMonths={1}
        />
        <div className="mt-2 border-t border-gray-100 pt-3">
          <div className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-gray-400">
            <Clock3 className="h-3.5 w-3.5 text-green-700" />
            Jam & Menit
          </div>
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
            <Select
              value={hour || "08"}
              onValueChange={(nextHour) => update(activeDate(), nextHour, minute || "00")}
            >
              <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
              <SelectContent className="max-h-60">
                {HOURS.map((item) => (
                  <SelectItem key={item} value={item}>{item}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <span className="text-sm font-semibold text-gray-400">:</span>
            <Select
              value={minute || "00"}
              onValueChange={(nextMinute) => update(activeDate(), hour || "08", nextMinute)}
            >
              <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
              <SelectContent className="max-h-60">
                {MINUTES.map((item) => (
                  <SelectItem key={item} value={item}>{item}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}
