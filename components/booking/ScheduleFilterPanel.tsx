"use client"

import { SlidersHorizontal } from "lucide-react"
import { Button } from "@/components/shadcn/button"
import { Checkbox } from "@/components/shadcn/checkbox"
import CurrencyInput from "@/components/shadcn/currency-input"
import { Label } from "@/components/shadcn/label"
import { Slider } from "@/components/shadcn/slider"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/shadcn/select"

export default function ScheduleFilterPanel({
  priceMin,
  effectivePriceMax,
  maxPrice,
  onPriceMinChange,
  onPriceMaxChange,
  selectedTime,
  onTimeChange,
  facilities,
  selectedFacilities,
  onToggleFacility,
  activeCount,
  onReset,
  idPrefix = "filter",
  embedded = false,
}: {
  priceMin: number
  effectivePriceMax: number
  maxPrice: number
  onPriceMinChange: (value: number) => void
  onPriceMaxChange: (value: number) => void
  selectedTime: string
  onTimeChange: (value: string) => void
  facilities: string[]
  selectedFacilities: string[]
  onToggleFacility: (facility: string) => void
  activeCount: number
  onReset: () => void
  idPrefix?: string
  embedded?: boolean
}) {
  return (
    <div className={embedded ? "bg-white" : "rounded-2xl border border-gray-200 bg-white p-5 shadow-sm"}>
      <div className="flex items-center justify-between gap-3 border-b border-gray-100 pb-3">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-green-700" />
          <h2 className="text-sm font-semibold text-gray-900">Filter</h2>
          {activeCount > 0 && (
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-green-700 px-1.5 text-[10px] font-bold text-white">
              {activeCount}
            </span>
          )}
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onReset}
          disabled={activeCount === 0}
          className="h-7 px-2 text-[11px]"
        >
          Reset
        </Button>
      </div>

      <div className="mt-5 space-y-2">
        <Label className="text-xs font-medium text-gray-700">Range Harga</Label>
        <div className="grid grid-cols-2 gap-2">
          <CurrencyInput
            value={priceMin}
            onChange={(value) => onPriceMinChange(value)}
            placeholder="Harga minimum"
            className="h-10 text-xs"
          />
          <CurrencyInput
            value={effectivePriceMax}
            onChange={(value) => onPriceMaxChange(value)}
            placeholder="Harga maksimum"
            className="h-10 text-xs"
          />
        </div>
        <Slider
          min={0}
          max={maxPrice}
          step={5000}
          value={[effectivePriceMax]}
          onValueChange={([value]) => onPriceMaxChange(value)}
          className="mt-3"
        />
        <div className="flex justify-between text-[10px] text-gray-400">
          <span>Rp {priceMin.toLocaleString("id-ID")}</span>
          <span>Rp {effectivePriceMax.toLocaleString("id-ID")}</span>
        </div>
      </div>

      <div className="mt-5 space-y-2 border-t border-gray-100 pt-4">
        <Label className="text-xs font-medium text-gray-700">Waktu Keberangkatan</Label>
        <Select value={selectedTime} onValueChange={onTimeChange}>
          <SelectTrigger><SelectValue placeholder="Semua waktu" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua</SelectItem>
            <SelectItem value="morning">Pagi</SelectItem>
            <SelectItem value="afternoon">Siang</SelectItem>
            <SelectItem value="evening">Sore</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="mt-5 border-t border-gray-100 pt-4">
        <Label className="mb-2 block text-xs font-medium text-gray-700">Fasilitas</Label>
        <div className="space-y-2">
          {facilities.length > 0 ? (
            facilities.map((facility) => {
              const id = `${idPrefix}-facility-${facility.replace(/\s+/g, "-").toLowerCase()}`
              return (
                <div key={facility} className="flex items-center gap-2.5">
                  <Checkbox
                    id={id}
                    checked={selectedFacilities.includes(facility)}
                    onCheckedChange={() => onToggleFacility(facility)}
                  />
                  <Label
                    htmlFor={id}
                    className="cursor-pointer text-xs font-normal text-gray-600"
                  >
                    {facility}
                  </Label>
                </div>
              )
            })
          ) : (
            <p className="text-[11px] text-gray-400">Belum ada data fasilitas.</p>
          )}
        </div>
      </div>
    </div>
  )
}
