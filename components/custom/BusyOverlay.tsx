import { LoaderCircle } from "lucide-react"

export default function BusyOverlay({
  label = "Memproses permintaan...",
}: {
  label?: string
}) {
  return (
    <div
      className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-2 rounded-[inherit] bg-white/80 px-6 text-center backdrop-blur-[2px]"
      role="status"
      aria-live="polite"
    >
      <LoaderCircle className="h-7 w-7 animate-spin text-green-700" />
      <p className="text-xs font-semibold text-gray-700">{label}</p>
    </div>
  )
}
