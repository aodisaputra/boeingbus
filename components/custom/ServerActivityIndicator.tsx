"use client"

import { useEffect, useState } from "react"
import { LoaderCircle } from "lucide-react"
import { AnimatePresence, motion } from "motion/react"
import { subscribeServerActivity } from "@/lib/server-activity"

export default function ServerActivityIndicator() {
  const [active, setActive] = useState(0)
  const [visible, setVisible] = useState(false)

  useEffect(() => subscribeServerActivity(setActive), [])

  useEffect(() => {
    if (active <= 0) {
      setVisible(false)
      return
    }

    const timer = window.setTimeout(() => setVisible(true), 180)
    return () => window.clearTimeout(timer)
  }, [active])

  return (
    <AnimatePresence>
      {visible && active > 0 && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          className="pointer-events-none fixed left-1/2 top-3 z-[120] flex -translate-x-1/2 items-center gap-2 rounded-full border border-green-200 bg-white/95 px-3.5 py-2 text-[11px] font-semibold text-green-800 shadow-lg shadow-green-900/10 backdrop-blur"
          role="status"
          aria-live="polite"
        >
          <LoaderCircle className="h-3.5 w-3.5 animate-spin text-green-700" />
          Memproses permintaan...
        </motion.div>
      )}
    </AnimatePresence>
  )
}
