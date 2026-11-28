"use client"

import { useCallback, useEffect, useState } from "react"
import { createPortal } from "react-dom"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { X } from "lucide-react"
import BusyOverlay from "./BusyOverlay"

interface DialogProps {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: string
  children: React.ReactNode
  maxWidth?: "sm" | "md" | "lg" | "xl" | "2xl" | "3xl" | "4xl" | "5xl" | "6xl"
  busy?: boolean
  busyLabel?: string
  bodyClassName?: string
}

export default function Dialog({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = "md",
  busy = false,
  busyLabel = "Memproses permintaan...",
  bodyClassName = "px-6 py-5 md:px-8",
}: DialogProps) {
  const reducedMotion = useReducedMotion()
  const [mounted, setMounted] = useState(false)
  const widthClass = {
    sm: "max-w-sm",
    md: "max-w-md",
    lg: "max-w-lg",
    xl: "max-w-xl",
    "2xl": "max-w-2xl",
    "3xl": "max-w-3xl",
    "4xl": "max-w-4xl",
    "5xl": "max-w-5xl",
    "6xl": "max-w-6xl",
  }[maxWidth]

  const requestClose = useCallback(() => {
    if (busy) return
    onClose()
  }, [busy, onClose])

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!open) return

    const body = document.body
    const root = document.documentElement
    const previousOverflow = body.style.overflow
    const previousPadding = body.style.paddingRight
    const scrollbarWidth = window.innerWidth - root.clientWidth

    body.style.overflow = "hidden"
    if (scrollbarWidth > 0) body.style.paddingRight = `${scrollbarWidth}px`

    return () => {
      body.style.overflow = previousOverflow
      body.style.paddingRight = previousPadding
    }
  }, [open])

  if (!mounted) return null

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="dialog"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reducedMotion ? 0 : 0.18, ease: "easeOut" }}
          className="fixed inset-0 z-[120] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-busy={busy}
        >
          <div className="absolute inset-0 bg-black/45 backdrop-blur-sm" />

          <motion.div
            initial={reducedMotion ? { opacity: 1 } : { scale: 0.96 }}
            animate={reducedMotion ? { opacity: 1 } : { scale: 1 }}
            exit={reducedMotion ? { opacity: 1 } : { scale: 0.98 }}
            transition={{ duration: reducedMotion ? 0 : 0.2, ease: "easeOut" }}
            className={`relative flex max-h-[calc(100dvh-2rem)] w-full ${widthClass} transform-gpu flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl shadow-green-950/10`}
          >
            <div inert={busy ? true : undefined} className="flex min-h-0 flex-1 flex-col">
              <div className="flex items-start justify-between gap-4 border-b border-gray-100 px-6 py-5 md:px-8">
                <div>
                  <h2 className="text-xl font-semibold tracking-tight text-gray-900">
                    {title}
                  </h2>
                  {subtitle && (
                    <p className="mt-1 text-xs leading-relaxed text-gray-500">
                      {subtitle}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={requestClose}
                  disabled={busy}
                  aria-label="Tutup dialog"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-500 shadow-xs transition-all duration-200 hover:-translate-y-px hover:border-green-300 hover:bg-green-50 hover:text-green-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-green-600/15 active:translate-y-0 active:scale-95 disabled:pointer-events-none disabled:opacity-50 motion-reduce:transform-none motion-reduce:transition-none"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className={`relative min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain ${bodyClassName}`}>
                {children}
              </div>
            </div>

            {busy && <BusyOverlay label={busyLabel} />}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  )
}
