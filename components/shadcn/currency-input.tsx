"use client"

import { Input } from "@/components/shadcn/input"

export default function CurrencyInput({
  value,
  onChange,
  placeholder = "Rp 0",
  className,
}: {
  value: number
  onChange: (value: number) => void
  placeholder?: string
  className?: string
}) {
  const display = value > 0 ? `Rp ${value.toLocaleString("id-ID")}` : ""

  return (
    <Input
      type="text"
      inputMode="numeric"
      value={display}
      placeholder={placeholder}
      onChange={(event) => {
        const digits = event.target.value.replace(/\D/g, "")
        onChange(digits ? Number(digits) : 0)
      }}
      className={className}
    />
  )
}
