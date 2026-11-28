'use client'

import { useState } from 'react'
import { motion, AnimatePresence, type Variants } from 'motion/react'

const containerVariants: Variants = {
  initial: { opacity: 0, scale: 0.8, y: -10, x: 10 },
  animate: { 
    opacity: 1, 
    scale: 1, 
    y: 0, 
    x: 0,
    transition: {
      type: "spring",
      stiffness: 400,
      damping: 25,
      staggerChildren: 0.1,
      delayChildren: 0.1
    }
  },
  exit: { 
    opacity: 0, 
    scale: 0.8, 
    y: -10, 
    x: 10,
    transition: { duration: 0.2 }
  }
}

const itemVariants: Variants = {
  initial: { opacity: 0, x: 10 },
  animate: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: 5 }
}

export default function ActionMenu({
  isDisabled,
  onEdit,
  onDelete,
}: {
  isDisabled?: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative inline-block text-left">
      <motion.button
        disabled={isDisabled}
        onClick={() => setOpen(!open)}
        className="border border-gray-200 disabled:bg-gray-100 active:scale-95 cursor-pointer rounded-lg bg-white hover:bg-gray-50 transition disabled:pointer-events-none w-fit px-3 py-1"
      >
        ⋮
      </motion.button>

      <AnimatePresence>
        {open && (
          <>
            <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
            
            <motion.div
              variants={containerVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              className="absolute right-0 mt-2 w-32 bg-white rounded-xl border border-gray-200 z-20 overflow-hidden"
            >
              <motion.button
                variants={itemVariants}
                onClick={() => {
                  onEdit();
                  setOpen(false);
                }}
                className="w-full text-left px-4 py-2.5 text-sm hover:bg-gray-50 cursor-pointer transition-colors border-none outline-none"
              >
                Edit
              </motion.button>
              
              <motion.button
                variants={itemVariants}
                onClick={() => {
                  onDelete();
                  setOpen(false);
                }}
                className="w-full text-left px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 cursor-pointer transition-colors border-none outline-none"
              >
                Delete
              </motion.button>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}