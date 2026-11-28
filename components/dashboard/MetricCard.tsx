"use client"

import { ArrowUpRight } from "lucide-react"

export default function MetricCard({
  label,
  value,
  valueCompact,
  helper,
  icon: Icon,
  tone = "light",
  onClick,
}: {
  label: string
  value: string
  valueCompact?: string
  helper: string
  icon: React.ComponentType<{ className?: string }>
  tone?: "light" | "green" | "orange" | "orangeSolid"
  onClick?: () => void
}) {
  const primary = tone === "green"
  const orange = tone === "orange"
  const orangeSolid = tone === "orangeSolid"
  const dark = primary || orangeSolid
  const interactive = Boolean(onClick)

  const surface = primary
    ? "border-green-900/20 bg-gradient-to-br from-green-950 via-green-900 to-green-700 text-white shadow-green-950/10"
    : orangeSolid
      ? "border-orange-900/20 bg-gradient-to-br from-orange-950 via-orange-900 to-orange-700 text-white shadow-orange-950/10"
      : orange
        ? "border-orange-200 bg-gradient-to-br from-orange-50 via-white to-white"
        : "border-gray-200 bg-white"
  const labelClass = primary
    ? "text-green-100/80"
    : orangeSolid
      ? "text-orange-100/80"
      : orange
        ? "text-orange-700/80"
        : "text-gray-500"
  const iconClass = dark
    ? "bg-white/10 text-white group-hover:bg-white/20"
    : orange
      ? "bg-orange-100 text-orange-700 group-hover:bg-orange-700 group-hover:text-white"
      : "bg-green-50 text-green-700 group-hover:bg-green-700 group-hover:text-white"
  const valueClass = dark ? "text-white" : "text-gray-900"
  const helperClass = primary
    ? "text-green-100/70"
    : orangeSolid
      ? "text-orange-100/70"
      : orange
        ? "text-orange-700/70"
        : "text-gray-400"

  return (
    <button
      type="button"
      onClick={onClick}
      tabIndex={interactive ? 0 : -1}
      aria-disabled={!interactive}
      className={`group relative flex min-h-[128px] w-full flex-col justify-between overflow-hidden rounded-2xl border p-3 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-green-600/15 sm:min-h-[152px] sm:p-5 ${
        interactive ? "cursor-pointer" : "cursor-default"
      } ${surface}`}
    >
      <span
        className={`pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full ${
          dark ? "bg-white/10" : orange ? "bg-orange-100/60" : "bg-green-50/70"
        }`}
      />
      <div className="relative flex items-start justify-between gap-2">
        <p className={`text-[10px] font-semibold uppercase leading-tight tracking-[0.1em] sm:text-[11px] sm:tracking-[0.14em] ${labelClass}`}>
          {label}
        </p>
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition sm:h-9 sm:w-9 ${iconClass}`}>
          <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
        </span>
      </div>
      <div className="relative mt-3 sm:mt-4">
        <p className={`break-words text-base font-semibold leading-tight tracking-tight tabular-nums min-[380px]:text-lg sm:text-2xl ${valueClass}`}>
          {valueCompact ? (
            <>
              <span className="sm:hidden">{valueCompact}</span>
              <span className="hidden sm:inline">{value}</span>
            </>
          ) : (
            value
          )}
        </p>
        <div className="mt-1 flex w-fit max-w-full flex-wrap items-center gap-x-2 gap-y-1">
          <p className={`line-clamp-2 text-[10px] leading-snug sm:line-clamp-none sm:text-[11px] sm:leading-relaxed ${helperClass}`}>{helper}</p>
          {interactive && (
            <span className={`inline-flex shrink-0 items-center gap-1 text-[10px] font-semibold ${primary ? "text-green-100" : orangeSolid ? "text-orange-100" : "text-green-700"}`}>
              <span className="hidden min-[400px]:inline">Detail</span>
              <ArrowUpRight className="h-3 w-3" />
            </span>
          )}
        </div>
      </div>
    </button>
  )
}
