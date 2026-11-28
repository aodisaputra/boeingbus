'use client'

import { Instagram, MessageCircle, Phone, MapPin } from 'lucide-react'
import { motion } from 'motion/react'
import { LANDING_CONTACTS } from '@/data/landing'
import { buildWhatsAppUrl } from '@/utils/whatsapp'

const footerVariants = {
  initial: { opacity: 0, y: 20 },
  animate: { 
    opacity: 1, 
    y: 0, 
    transition: { duration: 0.6, staggerChildren: 0.1 } 
  }
}

const itemVariants = {
  initial: { opacity: 0, y: 10 },
    animate: { 
    opacity: 1, 
    y: 0, 
    transition: { duration: 0.6, staggerChildren: 0.1 } 
  }
}

export default function Footer() {
  const currentYear = new Date().getFullYear()

  return (
    <footer className="bg-black pb-10 pt-14 text-gray-300 sm:pt-20">
      <motion.div 
        className="max-w-6xl mx-auto px-4 sm:px-6"
        initial="initial"
        whileInView="animate"
        viewport={{ once: true }}
        variants={footerVariants}
      >
        <div className="mb-12 grid grid-cols-1 gap-10 md:mb-16 md:grid-cols-12 md:gap-12">
          
          {/* Brand & Socials */}
          <motion.div variants={itemVariants} className="md:col-span-5 space-y-6">
            <div className="flex items-center gap-2 text-2xl text-white tracking-tighter">
              <span>Boeing<b className="bg-gradient-to-tr from-green-600 to-green-900 bg-clip-text text-transparent">Bus</b></span>
            </div>
            <p className="text-sm leading-relaxed max-w-sm text-gray-400">
              PT. Boeing Transport Nusantara menghadirkan pengalaman perjalanan bus antar kota yang aman dan nyaman untuk seluruh masyarakat.
            </p>
            <div className="flex gap-4">
              <motion.a
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                href={LANDING_CONTACTS.boeingbus.instagram}
                target="_blank"
                rel="noreferrer"
                aria-label="Instagram BoeingBus"
                className="inline-block rounded-xl bg-gradient-to-tr from-green-600 to-green-900 p-2 text-white hover:opacity-95"
              >
                <Instagram size={20} />
              </motion.a>
              <motion.a
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                href={
                  buildWhatsAppUrl(
                    LANDING_CONTACTS.boeingbus.whatsapp,
                    'Halo BoeingBus, saya menemukan kontak melalui website dan ingin bertanya mengenai layanan tiket bus antarkota.\n\nMohon informasi dan bantuannya. Terima kasih.'
                  ) || '#'
                }
                target="_blank"
                rel="noreferrer"
                aria-label="WhatsApp BoeingBus"
                className="inline-block rounded-xl border border-white/15 bg-white/5 p-2 text-green-300 hover:bg-white/10"
              >
                <MessageCircle size={20} />
              </motion.a>
            </div>
          </motion.div>

          {/* Navigasi */}
          <motion.div variants={itemVariants} className="md:col-span-3 space-y-6">
            <h4 className="text-white font-semibold tracking-wider text-sm">Navigasi</h4>
            <ul className="space-y-4 text-sm">
              {[
                { label: 'Beranda', href: '/#beranda' },
                { label: 'Tentang Kami', href: '/#tentang' },
                { label: 'Galeri', href: '/#galeri' },
                { label: 'Sewa Bus', href: '/#maharitas' },
                { label: 'Cara Pesan', href: '/#cara-pesan' },
                { label: 'FAQ', href: '/#faq' },
                { label: 'Kontak', href: '/#kontak' },
                { label: 'Daftar Jadwal', href: '/jadwal' }
              ].map((link) => (
                <li key={link.label}>
                  <motion.a 
                    whileHover={{ x: 5 }}
                    href={link.href} 
                    className="text-gray-400 hover:text-white transition inline-block"
                  >
                    {link.label}
                  </motion.a>
                </li>
              ))}
            </ul>
          </motion.div>

          {/* Alamat & Kontak */}
          <motion.div variants={itemVariants} className="md:col-span-4 space-y-6">
            <h4 className="text-white font-semibold tracking-wider text-sm">Alamat & Kontak</h4>
            <ul className="space-y-4 text-sm">
              <li className="flex text-gray-400 items-start gap-3">
                <MapPin size={20} className="shrink-0" />
                <span>10 Jl. Soekarno Hatta, Gn. Samarinda, Kec. Balikpapan Utara, Kota Balikpapan, Kalimantan Timur</span>
              </li>
              <li className="flex text-gray-400 items-center gap-3">
                <Phone size={20} className="shrink-0" />
                <span>+62 811-5932-300 (Operator)</span>
              </li>
            </ul>
          </motion.div>
        </div>

        {/* Copyright */}
        <motion.div 
          variants={itemVariants}
          className="pt-8 border-t border-gray-900 flex flex-col md:flex-row justify-between items-center gap-4 text-sm text-gray-400 tracking-wider"
        >
          <p>© {currentYear} BoeingBus - All rights reserved.</p>
        </motion.div>
      </motion.div>
    </footer>
  )
}