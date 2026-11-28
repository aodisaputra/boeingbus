"use client"

import * as React from "react"
import * as AlertDialogPrimitive from "@radix-ui/react-alert-dialog"
import { AnimatePresence } from "motion/react"
import { cn } from "@/lib/utils"
import BusyOverlay from "@/components/custom/BusyOverlay"

const AlertDialog = AlertDialogPrimitive.Root
const AlertDialogTrigger = AlertDialogPrimitive.Trigger
const AlertDialogBusyContext = React.createContext(false)

function AlertDialogContent({
  className,
  children,
  busy = false,
  busyLabel = "Memproses permintaan...",
  onEscapeKeyDown,
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Content> & {
  busy?: boolean
  busyLabel?: string
}) {
  return (
    <AlertDialogPrimitive.Portal>
      <AlertDialogPrimitive.Overlay className="bb-overlay fixed inset-0 z-50 bg-black/40 backdrop-blur-sm" />
      <AlertDialogPrimitive.Content
        className={cn(
          "bb-dialog-content fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-2xl border border-gray-200 bg-white p-6 shadow-2xl shadow-green-950/10 outline-none",
          className
        )}
        aria-busy={busy}
        onEscapeKeyDown={(event) => {
          onEscapeKeyDown?.(event)
          if (busy) event.preventDefault()
        }}
        {...props}
      >
        <AlertDialogBusyContext.Provider value={busy}>
          <div inert={busy ? true : undefined}>{children}</div>
          <AnimatePresence>
            {busy && <BusyOverlay label={busyLabel} />}
          </AnimatePresence>
        </AlertDialogBusyContext.Provider>
      </AlertDialogPrimitive.Content>
    </AlertDialogPrimitive.Portal>
  )
}

function AlertDialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Title>) {
  return (
    <AlertDialogPrimitive.Title
      className={cn("text-base font-semibold text-gray-900", className)}
      {...props}
    />
  )
}

function AlertDialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Description>) {
  return (
    <AlertDialogPrimitive.Description
      className={cn("mt-2 text-sm text-gray-500", className)}
      {...props}
    />
  )
}

function AlertDialogAction({
  className,
  disabled,
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Action>) {
  const busy = React.useContext(AlertDialogBusyContext)
  return (
    <AlertDialogPrimitive.Action
      className={cn(
        "inline-flex h-10 items-center justify-center rounded-xl bg-gradient-to-tr from-red-500 to-red-700 px-4 text-xs font-semibold text-white shadow-sm shadow-red-600/20 transition hover:opacity-95 disabled:pointer-events-none disabled:opacity-50",
        className
      )}
      disabled={disabled || busy}
      {...props}
    />
  )
}

function AlertDialogCancel({
  className,
  disabled,
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Cancel>) {
  const busy = React.useContext(AlertDialogBusyContext)
  return (
    <AlertDialogPrimitive.Cancel
      className={cn(
        "inline-flex h-10 items-center justify-center rounded-xl border border-gray-200 bg-white px-4 text-xs font-semibold text-gray-600 transition hover:border-green-300 hover:bg-green-50 hover:text-green-800 disabled:pointer-events-none disabled:opacity-50",
        className
      )}
      disabled={disabled || busy}
      {...props}
    />
  )
}

export {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogAction,
  AlertDialogCancel,
}
