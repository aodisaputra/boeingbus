"use client"

import { useMemo, useState } from "react"
import { motion, useReducedMotion } from "motion/react"
import { Check, ChevronDown, Search } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/shadcn/button"
import { Input } from "@/components/shadcn/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/shadcn/popover"
import { ScrollArea } from "@/components/shadcn/scroll-area"

export type SearchableOption = {
  value: string
  label: string
}

export default function SearchableSelect({
  value,
  options,
  onChange,
  placeholder = "Pilih opsi",
  searchPlaceholder = "Cari...",
  disabled = false,
  loading = false,
  className,
}: {
  value: string
  options: SearchableOption[]
  onChange: (value: string) => void
  placeholder?: string
  searchPlaceholder?: string
  disabled?: boolean
  loading?: boolean
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const reducedMotion = useReducedMotion()
  const selected = options.find((option) => option.value === value)
  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase()
    if (!term) return options
    return options.filter((option) => option.label.toLowerCase().includes(term))
  }, [options, query])

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          disabled={disabled || loading}
          className={cn("h-10 w-full justify-between px-3.5 font-normal", className)}
        >
          <span className={cn("truncate", !selected && "text-black")}>
            {loading ? "Memuat..." : selected?.label || placeholder}
          </span>
          <ChevronDown className="h-4 w-4 shrink-0 text-gray-400" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[var(--radix-popover-trigger-width)] p-2">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-green-700" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={searchPlaceholder}
            className="h-9 pl-8 text-xs"
          />
        </div>
        <ScrollArea className="mt-2 max-h-64">
          <div className="space-y-1.5 pr-2">
            {filtered.length > 0 ? (
              filtered.map((option, index) => (
                <motion.button
                  key={option.value}
                  type="button"
                  initial={reducedMotion ? false : { opacity: 0, x: -4 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{
                    duration: reducedMotion ? 0 : 0.16,
                    delay: reducedMotion ? 0 : Math.min(index * 0.02, 0.16),
                    ease: "easeOut",
                  }}
                  onClick={() => {
                    onChange(option.value)
                    setOpen(false)
                    setQuery("")
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-left text-[13px] outline-none transition-[background-color,color,transform] duration-150 focus-visible:ring-4 focus-visible:ring-green-600/15 active:scale-[0.99] ${
                    option.value === value
                      ? "bg-green-50 font-medium text-green-800"
                      : "font-normal text-gray-700 hover:bg-green-50/70 hover:text-green-800"
                  }`}
                >
                  <span className="truncate">{option.label}</span>
                  {option.value === value && <Check className="h-3.5 w-3.5 shrink-0" />}
                </motion.button>
              ))
            ) : (
              <p className="px-3 py-6 text-center text-xs text-gray-400">
                Tidak ada opsi.
              </p>
            )}
          </div>
        </ScrollArea>
      </PopoverContent>
    </Popover>
  )
}
