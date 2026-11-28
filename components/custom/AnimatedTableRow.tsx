"use client"

import { motion, useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export default function AnimatedTableRow({
  index = 0,
  className,
  children,
  onClick,
}: {
  index?: number
  className?: string
  children: React.ReactNode
  onClick?: React.MouseEventHandler<HTMLTableRowElement>
}) {
  const reducedMotion = useReducedMotion()

  return (
    <motion.tr
      initial={reducedMotion ? false : { opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{
        delay: reducedMotion ? 0 : Math.min(index * 0.03, 0.3),
        duration: reducedMotion ? 0 : 0.2,
        ease: "easeOut",
      }}
      className={cn("transition-colors", className)}
      onClick={onClick}
    >
      {children}
    </motion.tr>
  )
}
