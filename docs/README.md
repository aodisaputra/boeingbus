# Dokumentasi Teknis Sistem Tiket BoeingBus

Selamat datang di repositori dokumentasi resmi sistem pemesanan tiket bus **BoeingBus**. Dokumentasi ini disusun secara modular dan terstruktur agar dapat dipahami dengan cepat oleh pengembang (developer) maupun agen AI (AI Agent) yang akan menganalisis, memelihara, atau melanjutkan pengembangan proyek ini.

---

## 📌 Ringkasan Proyek

**BoeingBus** adalah aplikasi web pemesanan tiket bus antar-kota berbasis *End-to-End*. Sistem ini mencakup seluruh siklus operasional tiket:
1. **Pencarian & Reservasi**: Penumpang dapat mencari rute antarkota, melihat ketersediaan kursi secara real-time, dan melakukan pemesanan.
2. **Pembayaran Digital (QRIS Midtrans Sandbox)**: Pembayaran tiket menggunakan QRIS yang terintegrasi dengan Payment Gateway Midtrans (mode Sandbox), dengan auto-settlement melalui webhook.
3. **Penerbitan & Pelacakan Tiket**: Penumpang memperoleh kode booking unik untuk memantau status pembayaran dan mencetak/melihat e-ticket.
4. **Verifikasi Staf Lapangan**: Petugas memverifikasi tiket sekali pakai dalam window 1 jam sebelum keberangkatan sampai waktu tiba.
5. **Dasbor Performa**: Halaman utama `/dasbor` menampilkan pendapatan, tiket terjual, potensi pendapatan dan potensi tiket dari seluruh jadwal OPEN, ringkasan Hari Ini/Pekan Ini/Bulan Ini/Tahun Ini/Semua Periode berdasarkan tanggal pembayaran, tren tahunan dan bulanan, komposisi rute/unit, matriks bulanan, serta kalender pendapatan yang dapat ditelusuri ke tiket PAID.
6. **Dashboard Operasional**: Manajemen armada, rute kota, fasilitas, jadwal keberangkatan, pemesanan, refund, dan laporan untuk Admin dan Operator bus.
7. **Promosi Armada Mitra**: Duta Maharitas ditampilkan sebagai armada perusahaan mitra di bawah kepemilikan yang sama untuk kebutuhan sewa bus dan rombongan.

---

## 📂 Struktur & Peta Dokumen

Dokumentasi dipisahkan ke dalam beberapa domain spesifik (tidak disatukan dalam satu file besar) untuk memudahkan pencarian dan mencegah tumpang tindih konteks:

```
docs/
├── README.md                              # Peta navigasi dokumentasi (File ini)
│
├── design/                                # Panduan desain & UI/UX
│   └── design-guidelines.md               # Palet, tipografi, komponen, aksesibilitas, SEO
│
├── features/                              # Fitur lintas domain
│   ├── account-settings.md                # Profil, password, nomor HP
│   └── ticket-pdf.md                      # Template & distribusi PDF tiket
│
├── development/                           # Standar kerja developer/AI Agent
│   ├── verification.md                    # Gate build + smoke test (tanpa lint/typecheck rutin)
│   └── schedule-auto-cron.md              # Runner jadwal otomatis untuk Windows & cPanel
│
├── architecture/                          # Arsitektur sistem & infrastruktur dasar
│   ├── overview.md                        # Ikhtisar arsitektur sistem, stack teknologi & direktori
│   ├── database-schema.md                 # Skema basis data, ERD, relasi Prisma, & kamus data
│   ├── authentication-roles.md            # Autentikasi (NextAuth), RBAC (ADM, OPT, STAFF), hak akses
│   └── captcha-turnstile.md               # Captcha Cloudflare Turnstile & access token
│
├── business-logic/                        # Logika bisnis & aturan sistem
│   ├── booking-lifecycle.md               # State machine WAITING hingga REFUNDED
│   ├── booking-reasons.md                 # Konstanta kategori alasan status
│   ├── manual-booking-static-qris.md      # Booking manual, QRIS statis, validasi operator
│   └── schedule-management.md             # Manajemen kapasitas kursi, armada, dan jadwal dinamis
│
├── api-reference/                         # Spesifikasi teknis endpoint API
│   ├── public-endpoints.md                # API publik (pencarian jadwal, kota, reservasi, tiket)
│   ├── operator-endpoints.md              # API dashboard operator (kelola armada, jadwal, status booking)
│   ├── export-endpoints.md                # API export CSV laporan booking PAID
│   └── staff-endpoints.md                 # API petugas terminal (verifikasi tiket)
│
├── payment-midtrans/                      # Integrasi Payment Gateway Midtrans (QRIS Sandbox)
│   ├── qris-integration-plan.md           # Rencana & spesifikasi teknis pembuatan transaksi QRIS
│   ├── webhook-and-notification.md        # Handler webhook Midtrans, verifikasi signature, & auto-update
│   ├── refund.md                          # Refund pemesanan tanpa partial refund
│   └── testing-guide.md                   # Panduan pengujian & simulasi pembayaran QRIS Sandbox
│
└── roadmap/                               # Status pengembangan & panduan kelanjutan
    ├── current-status.md                  # Analisis kesenjangan kondisi terkini (Gap Analysis)
    └── task-checklist.md                  # Panduan aksi terurut untuk Developer/Agent berikutnya
```

---

## 🧭 Panduan Membaca untuk Developer & AI Agent

- **Untuk memahami gambaran arsitektur sistem**: Mulai dari [overview.md](file:///e:/ProjectFiles/Software/boeingbus/docs/architecture/overview.md) dan [database-schema.md](file:///e:/ProjectFiles/Software/boeingbus/docs/architecture/database-schema.md).
- **Untuk standar desain UI/UX**: Baca [design-guidelines.md](file:///e:/ProjectFiles/Software/boeingbus/docs/design/design-guidelines.md).
- **Untuk pengaturan akun**: Baca [account-settings.md](file:///e:/ProjectFiles/Software/boeingbus/docs/features/account-settings.md).
- **Untuk PDF tiket**: Baca [ticket-pdf.md](file:///e:/ProjectFiles/Software/boeingbus/docs/features/tiket-pdf.md).
- **Untuk standar verifikasi**: Baca [verification.md](file:///e:/ProjectFiles/Software/boeingbus/docs/development/verification.md). Gate rutin adalah `npm run build` + smoke test, tanpa lint/typecheck terpisah.
- **Untuk cron jadwal otomatis di Windows/cPanel**: Baca [schedule-auto-cron.md](file:///e:/ProjectFiles/Software/boeingbus/docs/development/schedule-auto-cron.md).
- **Untuk memahami hak akses dan peran akun**: Baca [authentication-roles.md](file:///e:/ProjectFiles/Software/boeingbus/docs/architecture/authentication-roles.md).
- **Untuk memahami bagaimana tiket diproses dan divalidasi**: Pelajari [booking-lifecycle.md](file:///e:/ProjectFiles/Software/boeingbus/docs/business-logic/booking-lifecycle.md).
- **Untuk alur booking manual + QRIS statis**: Baca [manual-booking-static-qris.md](file:///e:/ProjectFiles/Software/boeingbus/docs/business-logic/manual-booking-static-qris.md).
- **Untuk standar alasan status**: Baca [booking-reasons.md](file:///e:/ProjectFiles/Software/boeingbus/docs/business-logic/booking-reasons.md).
- **Untuk refund pemesanan**: Baca [refund.md](file:///e:/ProjectFiles/Software/boeingbus/docs/payment-midtrans/refund.md).
- **Untuk keamanan captcha dan access token**: Baca [captcha-turnstile.md](file:///e:/ProjectFiles/Software/boeingbus/docs/architecture/captcha-turnstile.md).
- **Untuk laporan/export CSV**: Baca [export-endpoints.md](file:///e:/ProjectFiles/Software/boeingbus/docs/api-reference/export-endpoints.md).
- **Untuk mengintegrasikan atau melanjutkan fitur pembayaran Midtrans QRIS**: Baca folder [payment-midtrans](file:///e:/ProjectFiles/Software/boeingbus/docs/payment-midtrans/qris-integration-plan.md) beserta [webhook-and-notification.md](file:///e:/ProjectFiles/Software/boeingbus/docs/payment-midtrans/webhook-and-notification.md).
- **Untuk mengetahui apa yang harus dikerjakan selanjutnya**: Lihat [task-checklist.md](file:///e:/ProjectFiles/Software/boeingbus/docs/roadmap/task-checklist.md).
