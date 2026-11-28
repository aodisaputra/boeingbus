# 🚍 BoeingBus - Sistem Pemesanan Tiket Bus End-to-End

Aplikasi pemesanan tiket bus antarkota berbasis web modern yang dibangun menggunakan **Next.js 16**, **React 19**, **Prisma ORM**, dan terintegrasi dengan **Midtrans Payment Gateway (QRIS Sandbox)**.

---

## 🌟 Fitur Utama

- **Pencarian Rute & Jadwal Dinamis**: Penumpang dapat mencari rute bus, ketersediaan kursi real-time, dan fasilitas armada.
- **Dua Mode Pembayaran**: Bayar online QRIS Midtrans (dapat diaktifkan/nonaktifkan) atau booking manual + pembayaran QRIS statis melalui operator.
- **State Machine Lengkap**: `WAITING → CONFIRMED/PENDING → PAID → CHECKED_IN → BOARDING → COMPLETED`, dengan `CANCELLED`, `EXPIRED`, dan `REFUND_*`.
- **Kunci Kursi di CONFIRMED**: Kursi dikurangi saat konfirmasi, bukan saat pembayaran, dan dikembalikan saat cancel/expire/refund.
- **Refund Midtrans & Manual**: `REFUND_PROCESSING → REFUNDED` atau `REFUND_FAILED` untuk QRIS statis, cash, transfer, dan pembayaran online Midtrans.
- **Duta Maharitas**: Section promosi sewa armada mitra di landing page, dengan CTA WhatsApp terpisah.
- **Alasan Terstandarisasi**: Dropdown kategori alasan untuk PENDING, CANCELLED, dan REFUND_*.
- **Self Check-In Mandiri**: Penumpang dapat melakukan check-in sebelum jadwal berangkat melalui kode booking.
- **Verifikasi Staf Lapangan**: Petugas terminal (`STAFF`) memvalidasi boarding pass penumpang di gerbang bus.
- **Captcha Cloudflare Turnstile**: Perlindungan pada login, booking, check-in, dan pelacakan tiket.
- **Export Laporan CSV**: Laporan booking PAID berdasarkan tanggal keberangkatan, dengan filter tanggal opsional dan preview per bis/rute/jadwal.
- **Dashboard Operator & Admin**: Data shared multi-operator, RBAC ADM/OPT, card/table view, search, pagination, refresh, detail booking, dan PDF tiket.
- **Pengaturan Akun**: Fullname, nomor HP/WhatsApp, dan ganti password dengan verifikasi password lama.

---

## 📚 Dokumentasi Lengkap Proyek

Dokumentasi teknis terstruktur telah disusun secara modular di dalam folder [`docs/`](file:///e:/ProjectFiles/Software/boeingbus/docs/README.md):

- 📖 [**Indeks Dokumentasi**](file:///e:/ProjectFiles/Software/boeingbus/docs/README.md): Peta navigasi seluruh dokumen proyek.
- 🏗️ [**Arsitektur Sistem**](file:///e:/ProjectFiles/Software/boeingbus/docs/architecture/overview.md): Stack teknologi, struktur direktori, dan data flow.
- 🗃️ [**Skema Basis Data**](file:///e:/ProjectFiles/Software/boeingbus/docs/architecture/database-schema.md): Diagram ERD, kamus data tabel, dan relasi Prisma ORM.
- 🔐 [**Autentikasi & RBAC**](file:///e:/ProjectFiles/Software/boeingbus/docs/architecture/authentication-roles.md): Implementasi NextAuth dan hak akses (ADM, OPT, STAFF).
- 🔄 [**Siklus Hidup Booking**](file:///e:/ProjectFiles/Software/boeingbus/docs/business-logic/booking-lifecycle.md): State machine `WAITING` s/d `REFUNDED`.
- 🧾 [**Booking Manual & QRIS Statis**](file:///e:/ProjectFiles/Software/boeingbus/docs/business-logic/manual-booking-static-qris.md): Alur WAITING → CONFIRMED → PENDING → PAID.
- 📋 [**Alasan Status Booking**](file:///e:/ProjectFiles/Software/boeingbus/docs/business-logic/booking-reasons.md): Konstanta kategori alasan PENDING/CANCELLED/REFUND.
- 💸 [**Refund Midtrans & Manual**](file:///e:/ProjectFiles/Software/boeingbus/docs/payment-midtrans/refund.md): Status REFUND_PROCESSING, REFUND_FAILED, REFUNDED untuk Midtrans dan pembayaran manual.
- 🛡️ [**Captcha Turnstile**](file:///e:/ProjectFiles/Software/boeingbus/docs/architecture/captcha-turnstile.md): Integrasi captcha dan access token booking.
- 🎨 [**Design Guidelines**](file:///e:/ProjectFiles/Software/boeingbus/docs/design/design-guidelines.md): Palet, komponen, aksesibilitas, dan aturan UI.
- ⚙️ [**Pengaturan Akun**](file:///e:/ProjectFiles/Software/boeingbus/docs/features/account-settings.md): Profil, password, dan nomor HP.
- 🧾 [**PDF Tiket**](file:///e:/ProjectFiles/Software/boeingbus/docs/features/tiket-pdf.md): Template PDF dan distribusi manual.
- ✅ [**Standar Verifikasi**](file:///e:/ProjectFiles/Software/boeingbus/docs/development/verification.md): Gate `npm run build` + smoke test tanpa lint/typecheck rutin.
- 🚌 [**Manajemen Jadwal & Kursi**](file:///e:/ProjectFiles/Software/boeingbus/docs/business-logic/schedule-management.md): Logika cut-off time, ketersediaan kursi, dan pencegahan overselling.
- 🔌 [**Referensi API Publik**](file:///e:/ProjectFiles/Software/boeingbus/docs/api-reference/public-endpoints.md): Dokumentasi API pencarian, booking, dan check-in.
- 🔌 [**Referensi API Operator**](file:///e:/ProjectFiles/Software/boeingbus/docs/api-reference/operator-endpoints.md): Dokumentasi API pengelolaan booking dan armada.
- 🔌 [**Referensi API Staf**](file:///e:/ProjectFiles/Software/boeingbus/docs/api-reference/staff-endpoints.md): Dokumentasi API verifikasi tiket di terminal.
- 📤 [**API Export CSV**](file:///e:/ProjectFiles/Software/boeingbus/docs/api-reference/export-endpoints.md): Filter tanggal keberangkatan, preview, dan format laporan.
- 💳 [**Rencana Integrasi QRIS**](file:///e:/ProjectFiles/Software/boeingbus/docs/payment-midtrans/qris-integration-plan.md): Spesifikasi teknis integrasi Midtrans Core API QRIS.
- 🔔 [**Webhook & Auto-Settlement**](file:///e:/ProjectFiles/Software/boeingbus/docs/payment-midtrans/webhook-and-notification.md): Penanganan notifikasi HTTP POST dan verifikasi SHA-512 signature.
- 🧪 [**Panduan Pengujian Sandbox**](file:///e:/ProjectFiles/Software/boeingbus/docs/payment-midtrans/testing-guide.md): Langkah simulasi pembayaran via Midtrans QRIS Simulator.
- 📊 [**Analisis Status Terkini (Gap Analysis)**](file:///e:/ProjectFiles/Software/boeingbus/docs/roadmap/current-status.md): Pemetaan modul selesai vs kebutuhan tertunda.
- 📋 [**Checklist Tugas Lanjutan**](file:///e:/ProjectFiles/Software/boeingbus/docs/roadmap/task-checklist.md): Panduan langkah konkret bagi Developer/Agent selanjutnya.

---

## 🚀 Memulai Pengembangan Lokal (Getting Started)

### 1. Salin Pengaturan Lingkungan
```bash
cp .env.example .env
```
Sesuaikan konfigurasi database MySQL/MariaDB, kredensial Midtrans Sandbox, Cloudflare Turnstile, dan nomor operator pada file `.env`.

Konfigurasi penting:
- `NEXT_PUBLIC_ENABLE_MIDTRANS_QRIS=false` → sembunyikan pembayaran online dan gunakan booking + QRIS statis.
- `NEXT_PUBLIC_TURNSTILE_SITE_KEY` & `TURNSTILE_SECRET_KEY` → aktifkan captcha.
- `NEXT_PUBLIC_STATIC_QRIS_IMAGE` → path gambar QRIS statis.
- `NEXT_PUBLIC_OPERATOR_WHATSAPP` → fallback nomor operator jika `User.phoneNumber` kosong.
- `NEXT_PUBLIC_MAHARITAS_WHATSAPP` → kontak promosi sewa Duta Maharitas.

### 2. Jalankan Migrasi & Seed Database
```bash
npx prisma migrate dev
npx tsx prisma/seeds/all.seed.ts
npm run migrate:status-v2
```

### 3. Jalankan Development Server
```bash
npm run dev
```
Buka [http://localhost:3000](http://localhost:3000) pada browser Anda.

---

## ✅ Verifikasi

Verifikasi rutin cukup:

```bash
npm run build
```

Lanjutkan dengan smoke test pada halaman/API yang berubah.

Catatan:
- Linting **tidak dijalankan** sebagai bagian dari verifikasi rutin.
- Typecheck terpisah (`npx tsc --noEmit`) tidak wajib karena `next build` sudah memeriksa TypeScript.
- Jika build gagal karena artefak `.next` korup, hapus `.next` lalu build ulang.

Panduan lengkap: [`docs/development/verification.md`](docs/development/verification.md).
