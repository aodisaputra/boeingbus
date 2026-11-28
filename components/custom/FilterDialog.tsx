"use client"

import { Button } from "@/components/shadcn/button"
import Dialog from "./Dialog"

export default function FilterDialog({
  open,
  onClose,
  title = "Filter",
  description = "Pilih kriteria filter lalu terapkan.",
  activeCount = 0,
  onApply,
  onReset,
  children,
  maxWidth = "lg",
}: {
  open: boolean
  onClose: () => void
  title?: string
  description?: string
  activeCount?: number
  onApply: () => void
  onReset: () => void
  children: React.ReactNode
  maxWidth?: "sm" | "md" | "lg" | "xl" | "2xl"
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      subtitle={`${description} ${activeCount} filter aktif.`}
      maxWidth={maxWidth}
    >
      <div className="space-y-5">
        <div className="space-y-4">{children}</div>
        <div className="sticky bottom-0 -mx-6 -mb-5 mt-8 flex justify-end gap-2 border-t border-gray-100 bg-white px-6 py-4 md:-mx-8 md:px-8">
          <Button type="button" variant="outline" onClick={onReset}>
            Reset
          </Button>
          <Button type="button" onClick={onApply}>
            Terapkan
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
