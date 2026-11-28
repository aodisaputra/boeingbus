'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { signOut, useSession } from 'next-auth/react'
import { AnimatePresence, motion } from 'motion/react'
import {
  ChevronDown,
  ChevronRight,
  Home,
  LogOut,
  Menu,
  Settings,
  UserRound,
} from 'lucide-react'
import { SIDEBAR_ITEMS } from '@/data/data'
import LiveClock from './LiveClock'

const EXTRA_BREADCRUMBS: Record<string, { section: string; label: string }> = {
  "/dasbor/pengaturan": { section: "Akun", label: "Pengaturan" },
  "/dasbor/verifikasi-tiket": {
    section: "Kernet",
    label: "Verifikasi Tiket",
  },
}

function getBreadcrumb(pathname: string) {
  if (EXTRA_BREADCRUMBS[pathname]) return EXTRA_BREADCRUMBS[pathname]
  if (pathname.startsWith("/dasbor/jadwal/")) {
    return { section: "Data Induk", label: "Detail Jadwal" }
  }
  if (pathname.startsWith("/dasbor/pemesanan/")) {
    return {
      section: "Operasional",
      label: pathname.includes("/tiket/") ? "Detail Tiket" : "Detail Pemesanan",
    }
  }

  for (const category of SIDEBAR_ITEMS) {
    const item = category.children?.find((child) => child.path === pathname)
    if (item) {
      return {
        section: category.label === item.label ? null : category.label,
        label: item.label,
      }
    }
  }

  return { section: null, label: 'Dasbor' }
}

export default function DashboardHeader({
  onOpenSidebar,
}: {
  onOpenSidebar?: () => void
}) {
  const { data: session } = useSession()
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement | null>(null)

  const name = session?.user?.fullName || session?.user?.name || 'Pengguna'
  const role = String(session?.user?.role || '')
  const initial = name.charAt(0).toUpperCase()
  const breadcrumb = getBreadcrumb(pathname)

  useEffect(() => {
    setOpen(false)
  }, [pathname])

  useEffect(() => {
    if (!open) return

    const onClick = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }

    document.addEventListener('mousedown', onClick)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onClick)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return (
    <header className="sticky top-0 z-40 border-b border-gray-200/80 bg-white/80 px-3 py-3 shadow-[0_1px_0_rgba(0,0,0,0.02)] backdrop-blur sm:px-4 md:px-6">
      <div className="flex items-center justify-between gap-2 sm:gap-4">
        <div className="flex min-w-0 items-center gap-2 text-xs text-gray-500">
          <button
            type="button"
            onClick={onOpenSidebar}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-600 transition hover:bg-gray-50 hover:text-gray-900 lg:hidden"
            aria-label="Buka menu dashboard"
          >
            <Menu className="h-4 w-4" />
          </button>
          <div className="hidden shrink-0 items-center gap-2 sm:flex">
            <Link
              href="/dasbor"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-500 transition hover:bg-gray-50 hover:text-gray-900"
              aria-label="Dashboard"
            >
              <Home className="h-3.5 w-3.5" />
            </Link>
            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-gray-300" />
          </div>
          {breadcrumb.section && (
            <>
              <span className="hidden truncate font-medium text-gray-500 sm:inline">
                {breadcrumb.section}
              </span>
              <ChevronRight className="hidden h-3.5 w-3.5 shrink-0 text-gray-300 sm:inline" />
            </>
          )}
          <span className="truncate text-sm font-semibold text-gray-900">
            {breadcrumb.label}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <div className="hidden rounded-xl border border-gray-200 bg-white px-3 py-2 shadow-xs md:block">
            <LiveClock compact />
          </div>

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setOpen((value) => !value)}
              aria-expanded={open}
              aria-haspopup="menu"
              className="flex items-center gap-2 rounded-2xl border border-gray-200 bg-white px-2 py-2 shadow-xs transition hover:border-gray-300 hover:shadow-sm sm:gap-3 sm:px-2.5"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-green-50 text-sm font-bold text-green-700">
                {initial || <UserRound className="h-4 w-4" />}
              </span>
              <span className="hidden text-left sm:block">
                <span className="block max-w-36 truncate text-xs font-semibold text-gray-900">
                  {name}
                </span>
                <span className="block text-[10px] uppercase tracking-wider text-gray-400">
                  {role}
                </span>
              </span>
              <ChevronDown
                className={`hidden h-4 w-4 text-gray-400 transition-transform sm:block ${open ? 'rotate-180' : ''}`}
              />
            </button>

            <AnimatePresence>
              {open && (
                <motion.div
                  initial={{ opacity: 0, y: -6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.98 }}
                  transition={{ duration: 0.16 }}
                  className="absolute right-0 top-[calc(100%+10px)] w-[min(16rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-gray-200 bg-white p-1.5 shadow-xl"
                  role="menu"
                >
                  <Link
                    href="/dasbor/pengaturan"
                    role="menuitem"
                    className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-green-50 hover:text-green-800"
                  >
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gray-50 text-gray-500">
                      <Settings className="h-4 w-4" />
                    </span>
                    <span>
                      <span className="block">Settings</span>
                      <span className="block text-[11px] font-normal text-gray-400">
                        Profil, password, dan keamanan
                      </span>
                    </span>
                  </Link>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => signOut({ callbackUrl: '/masuk' })}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-red-600 transition hover:bg-red-50"
                  >
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-50 text-red-500">
                      <LogOut className="h-4 w-4" />
                    </span>
                    <span>
                      <span className="block">Logout</span>
                      <span className="block text-[11px] font-normal text-red-400">
                        Keluar dari akun ini
                      </span>
                    </span>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </header>
  )
}
