import { LoaderCircle } from "lucide-react"

export default function Loading({
  label = "Memuat data...",
  fullScreen = false,
}: {
  label?: string
  fullScreen?: boolean
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center gap-2 text-xs font-medium text-gray-500 ${
        fullScreen ? "min-h-screen" : "min-h-[240px]"
      }`}
      role="status"
      aria-live="polite"
    >
      <LoaderCircle size={22} className="animate-spin text-green-700" />
      <span>{label}</span>
    </div>
  )
}
