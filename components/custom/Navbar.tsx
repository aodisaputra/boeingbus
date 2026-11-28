'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Menu, X } from 'lucide-react'
import { motion, AnimatePresence } from 'motion/react'
import LiveClock from './LiveClock'

const navItems = [
  { label: 'Beranda', href: '/#beranda' },
  { label: 'Tentang Kami', href: '/#tentang' },
  { label: 'Galeri', href: '/#galeri' },
  { label: 'Sewa Bus', href: '/#maharitas' },
  { label: 'Cara Pesan', href: '/#cara-pesan' },
  { label: 'FAQ', href: '/#faq' },
  { label: 'Kontak', href: '/#kontak' },
]

export default function Navbar() {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  useEffect(() => {
    const media = window.matchMedia('(min-width: 1024px)')
    const closeOnDesktop = () => {
      if (media.matches) setOpen(false)
    }

    media.addEventListener('change', closeOnDesktop)
    return () => media.removeEventListener('change', closeOnDesktop)
  }, [])

  return (
    <>
      <motion.header
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
        className="sticky top-0 z-[100] border-b border-gray-100 bg-white/90 py-3 shadow-sm backdrop-blur-xl sm:py-4"
      >
        <div className="mx-auto max-w-7xl px-3 sm:px-4 md:px-6">
          <div className="flex items-center justify-between gap-2 sm:gap-3">
            <Link href="/" className="flex items-center gap-2 group" aria-label="BoeingBus Beranda">
              <span className="text-lg tracking-tighter text-black sm:text-xl">
                Boeing<b className="bg-gradient-to-tr from-green-600 to-green-900 bg-clip-text text-transparent">Bus</b>
              </span>
            </Link>

            <nav className="hidden items-center rounded-full border border-gray-200/70 px-2 py-1 lg:flex">
              {navItems.map(item => (
                <motion.div
                  key={item.href}
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.96 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                >
                  <Link
                    href={item.href}
                    className="relative block rounded-full px-3 py-2 text-xs font-medium tracking-wide text-gray-600 transition hover:bg-gray-50 hover:text-black"
                  >
                    {item.label}
                  </Link>
                </motion.div>
              ))}
            </nav>

            <div className="flex items-center gap-2">
              <div className="hidden rounded-xl border border-gray-200 bg-white px-3 py-2 md:block">
                <LiveClock compact />
              </div>
              <Link
                href="/#cari-jadwal"
                className="hidden rounded-xl bg-black px-5 py-2.5 text-xs font-semibold tracking-wide text-white transition hover:bg-gray-800 sm:inline-block"
              >
                Pesan Tiket
              </Link>
              <Link
                href="/jadwal"
                className="hidden rounded-xl border border-gray-200 px-4 py-2.5 text-xs font-semibold tracking-wide text-gray-800 transition hover:bg-gray-50 lg:inline-block"
              >
                Daftar Jadwal
              </Link>

              <button
                type="button"
                onClick={() => setOpen(true)}
                className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-gray-200 text-gray-700 lg:hidden"
                aria-label="Buka menu"
                aria-expanded={open}
              >
                <Menu className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>
      </motion.header>

      <AnimatePresence>
        {open && (
          <motion.div
            key="landing-mobile-nav"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-[110] lg:hidden"
          >
            <div
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
              onClick={() => setOpen(false)}
              aria-hidden="true"
            />

            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
              className="absolute inset-y-0 right-0 flex w-[min(20rem,calc(100vw-1rem))] flex-col border-l border-gray-200 bg-white shadow-2xl"
              role="dialog"
              aria-modal="true"
              aria-label="Menu navigasi"
            >
              <div className="flex h-16 items-center justify-between border-b border-gray-100 px-4">
                <Link
                  href="/"
                  onClick={() => setOpen(false)}
                  className="text-lg tracking-tighter text-black"
                >
                  Boeing<b className="bg-gradient-to-tr from-green-600 to-green-900 bg-clip-text text-transparent">Bus</b>
                </Link>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  autoFocus
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-gray-200 text-gray-500 transition hover:bg-gray-50 hover:text-gray-900"
                  aria-label="Tutup menu"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <nav className="flex-1 space-y-1 overflow-y-auto overscroll-contain px-4 py-4">
                <div className="pb-3">
                  <LiveClock compact />
                </div>
                {navItems.map(item => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className="flex min-h-11 items-center rounded-xl px-3 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
                  >
                    {item.label}
                  </Link>
                ))}
                <Link
                  href="/#cari-jadwal"
                  onClick={() => setOpen(false)}
                  className="mt-3 flex min-h-11 items-center justify-center rounded-xl bg-green-700 px-4 text-center text-sm font-semibold text-white transition hover:bg-green-800"
                >
                  Pesan Tiket
                </Link>
                <Link
                  href="/jadwal"
                  onClick={() => setOpen(false)}
                  className="flex min-h-11 items-center justify-center rounded-xl border border-gray-200 px-4 text-center text-sm font-semibold text-gray-800 transition hover:bg-gray-50"
                >
                  Daftar Jadwal
                </Link>
              </nav>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
