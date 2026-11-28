'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import {
  Activity,
  Bus,
  CalendarDays,
  Building2,
  ClipboardList,
  LayoutDashboard,
  MapPin,
  Settings,
  Shield,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react'
import { useSession } from 'next-auth/react'
import { SIDEBAR_ITEMS } from '@/data/data'

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  Dasbor: LayoutDashboard,
  Pengguna: Users,
  Peran: Shield,
  Bus,
  Jadwal: CalendarDays,
  Fasilitas: Building2,
  Kota: MapPin,
  Pemesanan: ClipboardList,
  'Log Aktivitas': Activity,
  'Verifikasi Tiket': ShieldCheck,
  Pengaturan: Settings,
}

type SidebarProps = {
  mobileOpen?: boolean
  onMobileClose?: () => void
}

export default function Sidebar({
  mobileOpen = false,
  onMobileClose,
}: SidebarProps) {
  const { data: session } = useSession()
  const pathname = usePathname()
  const reducedMotion = useReducedMotion()
  const [expanded, setExpanded] = useState(false)
  const [canExpand, setCanExpand] = useState(false)
  const closeTimer = useRef<number | null>(null)
  const role = String(session?.user?.role || '')

  useEffect(() => {
    const media = window.matchMedia('(min-width: 1024px)')
    const update = () => {
      setCanExpand(media.matches)
      if (!media.matches) setExpanded(false)
    }

    update()
    media.addEventListener('change', update)
    return () => {
      media.removeEventListener('change', update)
      if (closeTimer.current) window.clearTimeout(closeTimer.current)
    }
  }, [])

  const openSidebar = () => {
    if (!canExpand) return
    if (closeTimer.current) window.clearTimeout(closeTimer.current)
    setExpanded(true)
  }

  const closeSidebar = () => {
    if (!canExpand) return
    if (closeTimer.current) window.clearTimeout(closeTimer.current)
    closeTimer.current = window.setTimeout(() => setExpanded(false), 120)
  }

  const visibleCategories = SIDEBAR_ITEMS
    .filter((category) => category.roles.includes(role))
    .map((category) => ({
      ...category,
      children: category.children?.filter((item) => item.roles.includes(role)) ?? [],
    }))
    .filter((category) => category.children.length > 0)

  return (
    <>
      <motion.aside
        initial={false}
        animate={{
          width: expanded ? 256 : 76,
          paddingLeft: expanded ? 20 : 8,
          paddingRight: expanded ? 20 : 8,
        }}
        transition={{ duration: reducedMotion ? 0 : 0.22, ease: 'easeOut' }}
        onMouseEnter={openSidebar}
        onMouseLeave={closeSidebar}
        onFocusCapture={openSidebar}
        onBlurCapture={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
            closeSidebar()
          }
        }}
        className="sticky top-0 z-40 hidden h-screen shrink-0 flex-col overflow-x-hidden border-r border-gray-200 bg-white py-4 lg:flex"
        aria-label="Navigasi dashboard"
      >
        <div className="flex h-10 items-center">
          <AnimatePresence initial={false}>
            {expanded && (
              <motion.div
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -8 }}
                transition={{ duration: reducedMotion ? 0 : 0.16 }}
              >
                <Link
                  href="/dasbor"
                  className="block truncate rounded-lg text-lg tracking-tight text-black outline-none transition focus-visible:ring-4 focus-visible:ring-green-600/15"
                  aria-label="BoeingBus Dashboard"
                >
                  Boeing<b className="bg-gradient-to-tr from-green-600 to-green-900 bg-clip-text text-transparent">Bus</b>
                </Link>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <nav className="mt-6 flex-1 space-y-5 overflow-y-auto overflow-x-hidden">
          {visibleCategories.map((category) => {
            const standalone = category.label === category.children[0]?.label

            return (
              <div key={category.label}>
                <AnimatePresence initial={false}>
                  {expanded && !standalone && (
                    <motion.p
                      initial={{ opacity: 0, x: -6 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -6 }}
                      transition={{ duration: reducedMotion ? 0 : 0.14 }}
                      className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-wider text-gray-400"
                    >
                      {category.label}
                    </motion.p>
                  )}
                </AnimatePresence>
                <div className="space-y-1">
                  {category.children.map((item) => {
                    const Icon = ICONS[item.label] || LayoutDashboard
                    const active = pathname === item.path
                    return (
                      <Link
                        key={item.label}
                        href={item.path}
                        title={item.label}
                        aria-current={active ? 'page' : undefined}
                        className={`group relative flex items-center gap-3 rounded-lg py-2 text-sm outline-none transition-[background-color,color,transform,box-shadow] duration-200 ease-out hover:translate-x-0.5 active:scale-[0.98] focus-visible:ring-4 focus-visible:ring-green-600/15 ${
                          expanded ? 'px-3' : 'justify-center px-2'
                        } ${
                          active
                            ? 'bg-green-50 font-semibold text-green-800'
                            : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                        }`}
                      >
                        {active && (
                          <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-green-700" />
                        )}
                        <Icon className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:scale-110 group-active:scale-95" />
                        {expanded ? (
                          <motion.span
                            initial={{ opacity: 0, x: -6 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ duration: reducedMotion ? 0 : 0.14 }}
                            className="truncate"
                          >
                            {item.label}
                          </motion.span>
                        ) : (
                          <span className="sr-only">{item.label}</span>
                        )}
                      </Link>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </nav>
      </motion.aside>

      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reducedMotion ? 0 : 0.18 }}
              className="fixed inset-0 z-[80] bg-black/40 backdrop-blur-sm lg:hidden"
              onClick={onMobileClose}
              aria-hidden="true"
            />

            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: reducedMotion ? 0 : 0.22, ease: 'easeOut' }}
              className="fixed inset-y-0 left-0 z-[90] flex w-[min(280px,calc(100vw-2rem))] flex-col border-r border-gray-200 bg-white shadow-2xl lg:hidden"
              role="dialog"
              aria-modal="true"
              aria-label="Menu dashboard"
            >
              <div className="flex h-14 items-center justify-between border-b border-gray-100 px-4">
                <Link
                  href="/dasbor"
                  onClick={onMobileClose}
                  className="text-lg tracking-tight text-black"
                >
                  Boeing<b className="bg-gradient-to-tr from-green-600 to-green-900 bg-clip-text text-transparent">Bus</b>
                </Link>
                <button
                  type="button"
                  onClick={onMobileClose}
                  autoFocus
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-gray-200 text-gray-500 transition hover:bg-gray-50 hover:text-gray-900"
                  aria-label="Tutup menu"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <nav className="flex-1 space-y-5 overflow-y-auto overscroll-contain px-3 py-4">
                {visibleCategories.map((category) => {
                  const standalone = category.label === category.children[0]?.label

                  return (
                    <div key={category.label}>
                      {!standalone && (
                        <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                          {category.label}
                        </p>
                      )}
                      <div className="space-y-1">
                        {category.children.map((item) => {
                          const Icon = ICONS[item.label] || LayoutDashboard
                          const active = pathname === item.path

                          return (
                            <Link
                              key={item.label}
                              href={item.path}
                              onClick={onMobileClose}
                              aria-current={active ? 'page' : undefined}
                              className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm transition ${
                                active
                                  ? 'bg-green-50 font-semibold text-green-800'
                                  : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                              }`}
                            >
                              <Icon className="h-4 w-4 shrink-0" />
                              <span className="truncate">{item.label}</span>
                            </Link>
                          )
                        })}
                      </div>
                    </div>
                  )
                })}
              </nav>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  )
}
