"use client"

import * as React from "react"
import * as SheetPrimitive from "@radix-ui/react-dialog"
import { X } from "lucide-react"
import { AnimatePresence } from "motion/react"
import { cn } from "@/lib/utils"
import BusyOverlay from "@/components/custom/BusyOverlay"

const Sheet = SheetPrimitive.Root
const SheetTrigger = SheetPrimitive.Trigger
const SheetClose = SheetPrimitive.Close

function SheetContent({
  className,
  children,
  side = "right",
  busy = false,
  busyLabel = "Memproses permintaan...",
  onEscapeKeyDown,
  onInteractOutside,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Content> & {
  side?: "right" | "left"
  busy?: boolean
  busyLabel?: string
}) {
  return (
    <SheetPrimitive.Portal>
      <SheetPrimitive.Overlay className="bb-overlay fixed inset-0 z-50 bg-black/40 backdrop-blur-sm" />
      <SheetPrimitive.Content
        className={cn(
          "bb-sheet-content fixed top-0 z-50 h-full w-full max-w-md overflow-hidden border-gray-200 bg-white p-5 shadow-2xl outline-none",
          side === "right" ? "right-0 border-l" : "left-0 border-r",
          className
        )}
        aria-busy={busy}
        onEscapeKeyDown={(event) => {
          onEscapeKeyDown?.(event)
          if (busy) event.preventDefault()
        }}
        onInteractOutside={(event) => {
          onInteractOutside?.(event)
          if (busy) event.preventDefault()
        }}
        {...props}
      >
        <div inert={busy ? true : undefined}>{children}</div>
        <SheetPrimitive.Close
          disabled={busy}
          className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-gray-100 text-gray-500 transition hover:bg-green-50 hover:text-green-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <X className="h-4 w-4" />
          <span className="sr-only">Tutup</span>
        </SheetPrimitive.Close>
        <AnimatePresence>
          {busy && <BusyOverlay label={busyLabel} />}
        </AnimatePresence>
      </SheetPrimitive.Content>
    </SheetPrimitive.Portal>
  )
}

function SheetHeader({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("space-y-1 pr-8", className)} {...props} />
}

function SheetTitle({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Title>) {
  return (
    <SheetPrimitive.Title
      className={cn("text-lg font-semibold text-gray-900", className)}
      {...props}
    />
  )
}

function SheetDescription({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Description>) {
  return (
    <SheetPrimitive.Description
      className={cn("text-xs text-gray-500", className)}
      {...props}
    />
  )
}

export {
  Sheet,
  SheetTrigger,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
}
