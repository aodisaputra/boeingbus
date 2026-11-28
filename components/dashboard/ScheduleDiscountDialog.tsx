"use client"

import { useEffect, useState } from "react"
import { toast } from "sonner"
import api from "@/lib/axios"
import Dialog from "@/components/custom/Dialog"
import { Button } from "@/components/shadcn/button"
import { Input } from "@/components/shadcn/input"
import { Label } from "@/components/shadcn/label"
import {
  SCHEDULE_WEEKDAYS,
  type ScheduleWeekdayDiscount,
  validateDiscountPercent,
} from "@/lib/schedule-discount-shared"

type Props = {
  open: boolean
  onClose: () => void
  discounts: ScheduleWeekdayDiscount[]
  onSaved: () => void | Promise<void>
}

function formatRupiah(value: number) {
  return `Rp ${value.toLocaleString("id-ID")}`
}

export default function ScheduleDiscountDialog({
  open,
  onClose,
  discounts,
  onSaved,
}: Props) {
  const [values, setValues] = useState<Record<number, string>>({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    const next: Record<number, string> = {}
    for (const day of SCHEDULE_WEEKDAYS) {
      const current = discounts.find((item) => item.dayOfWeek === day.dayOfWeek)
      next[day.dayOfWeek] = String(current?.percent ?? 0)
    }
    setValues(next)
  }, [open, discounts])

  const handleSave = async () => {
    let payload

    try {
      payload = SCHEDULE_WEEKDAYS.map((day) => ({
        dayOfWeek: day.dayOfWeek,
        percent: validateDiscountPercent(values[day.dayOfWeek] ?? 0),
      }))
    } catch (error: any) {
      toast.error(error?.message || "Persentase diskon tidak valid.")
      return
    }

    setSaving(true)
    try {
      await api.put("/api/schedule-discounts", { discounts: payload })
      toast.success("Template diskon berhasil disimpan.")
      await onSaved()
      onClose()
    } catch (error: any) {
      toast.error(
        error?.response?.data?.message || "Gagal menyimpan template diskon."
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Template Diskon Mingguan"
      subtitle="Atur persentase diskon berdasarkan hari keberangkatan WITA. Berlaku untuk jadwal baru dan edit jadwal tanpa booking."
      maxWidth="2xl"
      busy={saving}
      busyLabel="Menyimpan template diskon..."
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {SCHEDULE_WEEKDAYS.map((day) => {
            const percent = Number(values[day.dayOfWeek] ?? 0)
            const finalPrice = Math.round(
              (60000 * (100 - Math.min(99, Math.max(0, percent)))) / 100
            )

            return (
              <div
                key={day.dayOfWeek}
                className="rounded-xl border border-gray-200 bg-gray-50/60 p-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <Label htmlFor={`discount-${day.dayOfWeek}`}>{day.label}</Label>
                  <div className="flex items-center gap-1.5">
                    <Input
                      id={`discount-${day.dayOfWeek}`}
                      type="number"
                      min={0}
                      max={99}
                      step={1}
                      value={values[day.dayOfWeek] ?? "0"}
                      onChange={(event) =>
                        setValues((current) => ({
                          ...current,
                          [day.dayOfWeek]: event.target.value,
                        }))
                      }
                      className="h-9 w-20 text-right"
                    />
                    <span className="text-sm font-medium text-gray-500">%</span>
                  </div>
                </div>
                <p className="mt-2 text-[11px] text-gray-500">
                  Contoh {formatRupiah(60000)} → {formatRupiah(finalPrice)}
                </p>
              </div>
            )
          })}
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-800">
          Perubahan template tidak mengubah harga jadwal yang sudah ada.
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Batal
          </Button>
          <Button onClick={handleSave} loading={saving}>
            Simpan Template
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
