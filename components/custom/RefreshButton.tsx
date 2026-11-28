"use client"

import { RefreshCw } from "lucide-react"
import { Button } from "@/components/shadcn/button"

export default function RefreshButton({
  onClick,
  loading = false,
  label = "Muat Ulang",
  className = "",
}: {
  onClick: () => void
  loading?: boolean
  label?: string
  className?: string
}) {
  return (
    <Button
      type="button"
      variant="outline"
      onClick={onClick}
      loading={loading}
      className={`h-10 px-3.5 text-xs ${className}`}
    >
      {!loading && <RefreshCw className="h-4 w-4" />}
      <span>{loading ? "Memuat..." : label}</span>
    </Button>
  )
}
