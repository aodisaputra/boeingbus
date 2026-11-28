# Arsitektur Sistem & Gambaran Teknologi

Dokumen ini menjelaskan gambaran arsitektur aplikasi **BoeingBus**, stack teknologi yang digunakan, konvensi direktori, serta pola komunikasi antara komponen antarmuka (frontend) dan server (backend).

---

## 🛠️ Stack Teknologi

Aplikasi BoeingBus dibangun dengan arsitektur modern berbasis TypeScript monolitik terpadu (*Full-stack Next.js*):

| Komponen | Teknologi | Keterangan |
| :--- | :--- | :--- |
| **Framework Utama** | Next.js 16 (App Router) | Menggunakan arsitektur Server Components & Route Handlers |
| **Bahasa Pemrograman** | TypeScript 5 | Static typing di seluruh lapisan aplikasi |
| **Library UI** | React 19 | Runtime komponen UI terkini |
| **Styling & Desain** | Tailwind CSS v4 & PostCSS | Utility-first styling dan animasi modern |
| **Database ORM** | Prisma ORM 7 (`@prisma/client`) | Typed query builder dan schema management |
| **Database Engine** | MySQL / MariaDB | Menggunakan `@prisma/adapter-mariadb` |
| **Autentikasi** | NextAuth.js v4 | Credentials Provider dengan strategi session JWT |
| **Komunikasi HTTP** | Axios & Fetch API | Axios terkonfigurasi di `lib/axios.ts` |
| **Animasi** | Motion (`motion/react`) | Transisi halaman dan mikro-interaksi |
| **Notifikasi / Toast** | Sonner | Alert interaktif untuk feedback pengguna |
| **Ikonografi** | Lucide React | Set ikon representatif |
| **Payment Gateway** | Midtrans (Sandbox/Production) | Core API untuk QRIS dinamis; dapat dinonaktifkan via feature flag |
| **Pembayaran Manual** | QRIS Statis | Gambar QRIS di `public/assets/images/qris_payment.jpeg`, dikonfirmasi operator |
| **Captcha** | Cloudflare Turnstile | Verifikasi server-side pada form publik |
| **Export Laporan** | CSV (UTF-8 BOM) | Filter tanggal keberangkatan, preview per bis/rute/jadwal |

---

## 📁 Struktur Direktori Proyek

```
boeingbus/
├── app/                           # Next.js App Router
│   ├── (auth)/                    # Route Group untuk autentikasi publik
│   │   └── signin/page.tsx        # Halaman masuk untuk Admin/Operator/Staff
│   ├── (main)/                    # Route Group untuk alur pengguna publik
│   │   ├── schedules/             # Pencarian jadwal & pemilihan tiket
│   │   │   ├── page.tsx           # Daftar hasil pencarian jadwal bus
│   │   │   └── [id]/page.tsx      # Halaman checkout & pemesanan tiket
│   │   └── ticket/                # Alur tiket & verifikasi
│   │       ├── page.tsx           # Halaman detail e-ticket penumpang
│   │       └── verification/      # Halaman verifikasi oleh staf lapangan
│   ├── api/                       # API Route Handlers (RESTful Endpoints)
│   │   ├── auth/[...nextauth]/    # Handler sesi NextAuth
│   │   ├── bookings/              # Operasi data booking, status, check-in, verifikasi
│   │   ├── buses/                 # Operasi CRUD armada bus
│   │   ├── cities/                # Operasi CRUD kota/rute
│   │   ├── facilities/            # Operasi CRUD fasilitas bus
│   │   ├── roles/                 # Operasi master role sistem
│   │   ├── schedules/             # Operasi jadwal keberangkatan
│   │   ├── monitoring/            # Dasbor performa & drilldown tiket PAID
│   │   └── users/                 # Operasi manajemen user
│   ├── dashboard/                 # Panel kontrol terproteksi (Role-based)
│   │   ├── (data-master)/         # Master data: buses, cities, facilities, users, schedules
│   │   ├── (operations)/          # Operasi pemesanan, log aktivitas, laporan
│   │   └── page.tsx              # Dasbor revenue & tiket (ADM/OPT)
│   ├── globals.css                # Konfigurasi Tailwind CSS
│   ├── layout.tsx                 # Root layout dengan NextAuth Session Provider
│   └── page.tsx                   # Landing page (Pencarian rute, fitur check-in)
├── components/                    # Komponen UI modular
│   ├── custom/                    # Navbar, Footer, Sidebar, Dialog, Form, ActionMenu
│   └── shadcn/                    # Komponen UI primitif
├── data/                          # Data statis & konstan aplikasi
├── docs/                          # Dokumentasi teknis proyek (Folder ini)
├── hooks/                         # Custom React Hooks (contoh: `useFetch.tsx`)
├── lib/                           # Konfigurasi library pihak ketiga
│   ├── auth.ts                    # Konfigurasi NextAuth (authorize callback & JWT)
│   ├── axios.ts                   # Instance Axios dengan interceptor
│   ├── turnstile.ts               # Verifikasi Cloudflare Turnstile
│   ├── booking-access.ts          # Token akses booking (HMAC) untuk polling/check-in
│   ├── booking-export.ts          # Helper tanggal WITA dan pembentukan CSV
│   └── generated/prisma/          # Client Prisma terkompilasi
├── prisma/                        # Database management
│   ├── migrations/                # Riwayat migrasi SQL Prisma
│   ├── seeds/                     # Script data awal (role, akun default, bus)
│   ├── prisma.ts                  # Inisialisasi adapter MariaDB dan instance Prisma
│   └── schema.prisma              # Definisi skema dan model basis data
└── utils/                         # Fungsi utilitas (formatting tanggal, generator kode)
```

---

## 🔄 Pola Aliran Komunikasi (Data Flow)

1. **Publik / Customer (Client Component)**:
   - Komponen menggunakan hook `useFetch` atau instance Axios (`@/lib/axios`).
   - Tidak memerlukan sesi login untuk mencari jadwal, memesan tiket, atau melakukan check-in mandiri.
   - Form publik dilindungi Cloudflare Turnstile (login, booking, check-in, tracking tiket).
   - Setelah captcha berhasil, server menerbitkan access token booking untuk polling status tanpa captcha berulang.
   - Mengirim request ke Route Handler (misalnya: `POST /api/bookings`).

2. **Server Route Handlers (`app/api/**/route.ts`)**:
   - Memproses validasi payload data.
   - Melakukan interaksi database menggunakan instance tunggal `prisma` dari `@/prisma/prisma`.
   - Mengembalikan response JSON standar `{ data, message, total }` beserta status HTTP yang sesuai (200, 201, 400, 401, 403, 404, 500).

3. **Dashboard Terproteksi (Operator / Admin / Staff)**:
   - Sesi pengguna diverifikasi di sisi server via `getServerSession(authOptions)` atau di client via `useSession()`.
   - Operator dan Admin mengelola armada serta jadwal berdasarkan role, tanpa relasi kepemilikan bus.
   - Middleware `proxy.ts` memvalidasi sesi dan daftar path dashboard (`data/routes.ts`). Pengguna yang belum login diarahkan ke `/masuk`; path dashboard tidak terdaftar diarahkan ke `/dasbor`; role `STAFF` diarahkan ke `/tiket/verifikasi`.
   - URL publik yang tidak terdaftar diarahkan ke `/` melalui `app/not-found.tsx`; endpoint API tidak dikenal ditangani `app/api/[...notFound]/route.ts` dan tetap `404` JSON.
