import { cn } from "@/lib/utils"

export default function SectionGlow({
  variant = "green",
  className,
}: {
  variant?: "green" | "red" | "mixed"
  className?: string
}) {
  const greenA = "bg-green-200/30"
  const greenB = "bg-emerald-200/25"
  const redA = "bg-red-200/25"
  const redB = "bg-orange-200/20"

  return (
    <div
      aria-hidden="true"
      className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}
    >
      <div
        className={cn(
          "absolute -left-24 top-10 h-72 w-72 rounded-full blur-[100px]",
          variant === "red" ? redA : greenA
        )}
      />
      <div
        className={cn(
          "absolute -right-24 bottom-0 h-80 w-80 rounded-full blur-[110px]",
          variant === "red" ? redB : variant === "mixed" ? redA : greenB
        )}
      />
      {variant === "mixed" && (
        <div className="absolute left-1/2 top-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-green-100/20 blur-[90px]" />
      )}
    </div>
  )
}
