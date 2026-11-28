export const LANDING_CONTACTS = {
  boeingbus: {
    whatsapp: "628115932300",
    instagram: "https://www.instagram.com/boeingbus_balikpapan_samarinda",
  },
  maharitas: {
    whatsapp: "6281286529970",
    instagram: "https://www.instagram.com/buspariwisatabpn_dutamaharitas/",
  },
} as const

export const LANDING_WA_MESSAGES = {
  boeingbus: {
    general:
      "Halo BoeingBus, saya menghubungi melalui website BoeingBus.\n\nSaya ingin bertanya mengenai jadwal dan pemesanan tiket bus antarkota. Mohon informasi dan bantuannya.\n\nTerima kasih.",
    footer:
      "Halo BoeingBus, saya menemukan kontak melalui website dan ingin bertanya mengenai layanan tiket bus antarkota.\n\nMohon informasi dan bantuannya. Terima kasih.",
    booking:
      "Halo BoeingBus, saya menghubungi melalui website BoeingBus.\n\nSaya ingin menanyakan ketersediaan tiket bus antarkota. Mohon informasi jadwal, harga, dan ketersediaan kursinya.\n\nTerima kasih.",
  },
  maharitas: {
    general:
      "Halo Duta Maharitas, saya menghubungi melalui website BoeingBus.\n\nSaya ingin berkonsultasi mengenai layanan sewa bus untuk rombongan. Mohon informasi mengenai ketersediaan armada, rute, kapasitas penumpang, dan estimasi tarif.\n\nTerima kasih.",
    footer:
      "Halo Duta Maharitas, saya menemukan kontak melalui website dan ingin bertanya mengenai layanan sewa bus untuk rombongan.\n\nMohon informasi dan bantuannya. Terima kasih.",
  },
} as const

export const LANDING_FAQS = [
  {
    q: "Bagaimana cara memesan tiket?",
    a: "Cari jadwal sesuai rute dan tanggal, pilih kursi, isi data penumpang, pilih metode pembayaran. Tiket diterbitkan setelah pembayaran berhasil dan siap disimpan.",
  },
  {
    q: "Kapan tiket saya diterima?",
    a: "Tiket diterbitkan setelah pembayaran berhasil. Jika tiket belum diterima, hubungi operator melalui WhatsApp menggunakan nomor yang tertera.",
  },
  {
    q: "Apa yang harus ditunjukkan sebelum berangkat?",
    a: "Sebelum berangkat, penumpang wajib menunjukkan tiket yang diterima saat pembayaran berhasil kepada Kernet. Pastikan tiket dapat terlihat dengan baik saat pemeriksaan.",
  },
  {
    q: "Bagaimana jika tiket belum diterima?",
    a: "Hubungi operator melalui WhatsApp. Sertakan nama pemesan, kode booking (jika ada), rute, dan jadwal agar pengecekan lebih cepat.",
  },
] as const

export type GalleryBrand = "boeingbus" | "maharitas"

export type GalleryItem = {
  src: string
  alt: string
  title: string
  description: string
  brand: GalleryBrand
}

export const LANDING_GALLERY: GalleryItem[] = [
  {
    src: "/assets/images/boeing_facilities/ac.jpeg",
    alt: "Fasilitas AC di dalam armada BoeingBus",
    title: "AC yang Nyaman",
    description: "Kabinet tetap sejuk selama perjalanan, cocok untuk rute antarkota.",
    brand: "boeingbus",
  },
  {
    src: "/assets/images/boeing_facilities/cabin%20luggage.jpeg",
    alt: "Rak bagasi kabin BoeingBus",
    title: "Bagasi Kabin",
    description: "Tempat menyimpan tas kecil agar kabin tetap rapi dan nyaman.",
    brand: "boeingbus",
  },
  {
    src: "/assets/images/boeing_facilities/seats_1.jpeg",
    alt: "Kursi penumpang BoeingBus",
    title: "Kursi Penumpang",
    description: "Kursi ditata untuk perjalanan yang lebih santai dan teratur.",
    brand: "boeingbus",
  },
  {
    src: "/assets/images/boeing_facilities/seats_2.jpeg",
    alt: "Susunan kursi BoeingBus",
    title: "Ruang Duduk",
    description: "Susunan kursi membantu penumpang tetap nyaman sepanjang perjalanan.",
    brand: "boeingbus",
  },
  {
    src: "/assets/images/boeing_facilities/speaker.jpeg",
    alt: "Speaker audio di dalam BoeingBus",
    title: "Audio Kabin",
    description: "Informasi perjalanan dan hiburan tetap terdengar jelas.",
    brand: "boeingbus",
  },
  {
    src: "/assets/images/maharitas_facilities/ac.jpeg",
    alt: "Fasilitas AC di dalam armada Duta Maharitas",
    title: "AC yang Nyaman",
    description: "Kabin sejuk untuk perjalanan rombongan maupun sewa bus.",
    brand: "maharitas",
  },
  {
    src: "/assets/images/maharitas_facilities/cabin%20luggage.jpeg",
    alt: "Rak bagasi kabin Duta Maharitas",
    title: "Bagasi Kabin",
    description: "Ruang penyimpanan praktis untuk tas bawaan penumpang.",
    brand: "maharitas",
  },
  {
    src: "/assets/images/maharitas_facilities/seats_1.jpeg",
    alt: "Kursi penumpang Duta Maharitas",
    title: "Ruang Duduk",
    description: "Nyaman untuk perjalanan keluarga, komunitas, atau perusahaan.",
    brand: "maharitas",
  },
  {
    src: "/assets/images/maharitas_facilities/seats_2.jpeg",
    alt: "Susunan kursi Duta Maharitas",
    title: "Kursi Penumpang",
    description: "Tata letak kabin yang lega untuk perjalanan bersama.",
    brand: "maharitas",
  },
  {
    src: "/assets/images/maharitas_facilities/seats_3.jpeg",
    alt: "Detail kursi Duta Maharitas",
    title: "Detail Kursi",
    description: "Detail kenyamanan armada untuk kebutuhan sewa bus.",
    brand: "maharitas",
  },
]
