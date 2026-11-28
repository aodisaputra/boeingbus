# Analisis Status Saat Ini & Kesenjangan Fitur (Status & Gap Analysis)

Dokumen ini membedah status implementasi kode terkini pada repositori **BoeingBus**, memetakan modul yang telah berfungsi penuh (*Completed*), dan merangkum fitur-fitur yang siap digunakan.

> **Update v3:** Booking, Passenger, dan Ticket sudah dipisahkan. Booking hanya
> menyimpan status pembayaran; check-in, boarding, dan trip status berada di
> Ticket. Lihat [booking-lifecycle.md](../business-logic/booking-lifecycle.md)
> dan [database-schema.md](../architecture/database-schema.md).

---

## ✅ Modul yang Telah Berfungsi Penuh (Completed Features)

### 1. Fondasi Basis Data & Relasi
- Skema database Prisma terdefinisi lengkap di `prisma/schema.prisma`.
- Model mencakup: `Role`, `User`, `Bus`, `Facility`, `BusFacility`, `City`, `Schedule`, dan `Booking`.
- Script seed data awal (`prisma/seeds/all.seed.ts`) telah tersedia untuk inisialisasi akun Administrator, Operator, Staff, dan armada bus sampel.

### 2. Autentikasi & Proteksi Rute (RBAC + Middleware)
- Login berbasis kredensial (username/password) menggunakan NextAuth.js di `lib/auth.ts`.
- Proteksi rute edge dengan `proxy.ts` (Next.js 16) untuk memblokir akses tidak terautentikasi ke `/dasbor/*`.
- Penanganan pengalihan otomatis untuk peran `STAFF` ke `/tiket/verifikasi`.

### 3. Dashboard Admin & Operator
- Antarmuka manajemen armada bus, kota rute, jadwal keberangkatan, dan fasilitas di `app/dasbor/(data-master)`.
- Monitoring dan manajemen status booking penumpang di `app/dasbor/(operations)/bookings`.
- Operasi manual perubahan status booking ke `PAID` atau `CANCELLED` dengan penyesuaian otomatis kuota kursi (hanya mengembalikan kursi jika pesanan sebelumnya sudah lunas).

### 4. Portal Publik & Operasional Lapangan
- **Landing Page (`app/page.tsx`)**: Pencarian jadwal bus antarkota, tab self check-in mandiri, dan pelacakan tiket.
- **Halaman Jadwal (`app/(main)/jadwal/page.tsx`)**: Menampilkan daftar bus yang aktif beserta harga dan sisa kursi.
- **Halaman Formulir Pemesanan (`app/(main)/jadwal/[id]/page.tsx`)**: Validasi kuota kursi, deteksi status *Sold Out*, input data pemesan, dan kalkulasi tarif otomatis di server.
- **Halaman E-Ticket (`app/(main)/tiket/page.tsx`)**: Informasi tiket digital penumpang lengkap dengan metode pembayaran dan waktu konfirmasi.
- **Halaman Verifikasi Staf (`app/(main)/tiket/verifikasi/page.tsx`)**: Validasi boarding pass di terminal sebelum naik ke bus.

### 5. Sistem Pembayaran Midtrans QRIS (Sandbox Mode)
- **Modul Konektor (`lib/midtrans.ts`)**: Integrasi Midtrans Core API `/v2/charge` dengan tipe `qris`, verifikasi signature SHA-512, dan fungsi *atomic settlement* `settleBookingPayment`.
- **Pembuatan Transaksi (`POST /api/bookings`)**: Pengecekan kursi ketat, proteksi harga server, penerbitan QRIS, dan penyimpanan `paymentMethod = "QRIS"`.
- **Webhook Listener (`POST /api/payments/midtrans-webhook`)**: Handler otomatis untuk status `settlement`, `capture`, `expire`, dan `cancel` dengan verifikasi signature key SHA-512 dan idempotensi.
- **Auto-Sync & Status Check (`POST /api/bookings/status`)**: Pengecekan status real-time, auto-sinkronisasi langsung dengan Midtrans API, dan opsi simulasi bayar instan untuk pengujian lokal.
- **Antarmuka Checkout QRIS**: Dialog pembayaran interaktif menampilkan gambar QRIS, kode QR string, countdown timer 1 jam, polling otomatis 3.5 detik, dan animasi sukses instan.

### 6. Fitur Ticket Management & TicketHistory (Terintegrasi Booking)
- **Model `Ticket` & `TicketHistory`**: Model Prisma terelasi langsung dengan `Booking`, memiliki enum status `ACTIVE`, `USED`, dan `CANCELLED`, kode tiket unik (`TKT-BB-XXXXXX-01`), dan QR Code.
- **Auto-Generation Idempotent**: Tiket otomatis diterbitkan sesuai jumlah penumpang (`totalPeople`) saat booking berstatus `PAID` (baik via webhook Midtrans, simulator bayar, maupun approval manual operator). Bebas dari tiket duplikat jika callback dipanggil berulang.
- **QR Code Terverifikasi Backend**: QR Code memuat identitas unik tiket dan `bookingCode`, dapat divalidasi via `POST /api/tickets/validate`.
- **Atomic Concurrency-Safe Check-In**: Endpoint `POST /api/tickets/check-in` menggunakan conditional update di basis data, menjamin satu tiket tidak dapat pernah digunakan dua kali dalam request bersamaan. Tiket `USED` atau `CANCELLED` tidak dapat digunakan kembali.
- **Pencatatan Audit Trail (`TicketHistory`)**: Mencatat pembuatan tiket dan seluruh transisi status dengan timestamp, aksi (`CREATED`, `CHECKED_IN`, `CANCELLED`), aktor (`SYSTEM`, `PASSENGER`, `STAFF`), dan catatan.
- **UI Boarding Pass & Detail Tiket**: Halaman `/tiket` menampilkan kartu tiket individual penumpang dengan QR Code siap scan, tombol check-in mandiri, dan log riwayat interaktif.

### 7. State Machine Booking Baru, QRIS Statis & Refund
- **Status baru**: `WAITING`, `CONFIRMED`, `PENDING`, `PAID`, `CHECKED_IN`, `BOARDING`, `COMPLETED`, `CANCELLED`, `EXPIRED`, `REFUND_PROCESSING`, `REFUND_FAILED`, `REFUNDED`.
- **Booking manual**: `WAITING` (24 jam, belum kunci kursi) → operator `CONFIRMED` (kunci kursi) → otomatis `PENDING` (bayar 1 jam) → `PAID`.
- **Booking Midtrans**: otomatis `CONFIRMED → PENDING`; kursi dikunci saat `CONFIRMED`.
- **Kursi**: dikurangi sekali saat `CONFIRMED`, dikembalikan saat `CANCELLED`/`EXPIRED`/`REFUNDED`.
- **WAITING** kedaluwarsa dihapus permanen; `PENDING` kedaluwarsa menjadi `EXPIRED`.
- **Alasan terstandarisasi** untuk PENDING/CANCELLED/REFUND_* pada `data/booking-reasons.ts`.
- **Refund Midtrans & Manual**: `REFUND_PROCESSING → REFUNDED/REFUND_FAILED`, retry dan sync status. Refund manual tersedia untuk QRIS statis, cash, dan transfer.
- **Landing armada terpisah**: E-Boeing untuk tiket BoeingBus; Duta Maharitas untuk promosi sewa armada.
- **QRIS statis**: gambar `public/assets/images/qris_payment.jpeg`, tombol WhatsApp operator.
- **Feature flag** `NEXT_PUBLIC_ENABLE_MIDTRANS_QRIS` tetap tersedia.

### 8. Captcha Cloudflare Turnstile
- Widget captcha pada login (credentials + OTP), booking, self check-in, dan pelacakan tiket.
- Verifikasi server-side + access token booking HMAC untuk polling/check-in tanpa captcha berulang.
- Dev bypass jika secret belum dikonfigurasi; production fail-closed.

### 9. Export Laporan CSV
- Endpoint `GET /api/bookings/export` untuk Admin/Operator.
- Filter **tanggal keberangkatan** opsional (kosong, satu, atau keduanya), date-only WITA.
- Hanya booking `PAID`.
- Preview hierarkis per bis → rute → jadwal → pemesan.
- CSV UTF-8 BOM delimiter `;`, baris datar dengan kolom kelompok.

### 10. Landing Page, Jadwal & Checkout Experience
- Landing page dirombak dengan kedua aset armada, hero pencarian, rute live, galeri armada, cara pesan, FAQ, CTA, dan jam WITA live.
- Akses check-in mandiri dan cek status dihapus dari landing/nav/footer.
- SEO: metadata, JSON-LD, robots, sitemap, `llms.txt`; halaman tiket `noindex`.
- Halaman jadwal: filter tanggal aktual, validasi rute, filter harga/fasilitas/operator/waktu, sort, pagination, empty/error state.
- Checkout: stepper, ringkasan, validasi inline, syarat, countdown Hari/Jam/Menit/Detik.
- Design guideline: `docs/design/design-guidelines.md`.

### 11. Dashboard Shared, Settings, Detail Booking & PDF
- Data Bus/Schedules/Facilities/Cities/Bookings shared untuk ADM/OPT.
- RBAC: ADM all access; OPT hanya modul operasional; Users/Roles khusus ADM.
- Halaman `/settings`: fullname, nomor HP, dan ganti password.
- Landing menampilkan daftar operator dari database.
- Master data memiliki card view, search, pagination, refresh, dan urutan createdAt DESC.
- Detail booking menampilkan BookingHistory, tiket, dan TicketHistory.
- PDF tiket satu file untuk semua tiket, dengan tombol lihat/unduh/WhatsApp manual.
- Metode pembayaran pencatatan hanya QRIS/CASH/TRANSFER.
- Dropdown alasan menampilkan kode.

### 12. Fitur History Booking (`BookingHistory`) & Validasi Verifikasi Tiket Staf
- **Model `BookingHistory`**: Terelasi langsung dengan `Booking` (`onDelete: Cascade`), mencatat setiap transisi status (`WAITING`, `CONFIRMED`, `PENDING`, `PAID`, `CHECKED_IN`, `BOARDING`, `CANCELLED`, `EXPIRED`, `REFUND_*`), timestamp `createdAt`, aksi, aktor (`SYSTEM`, `PASSENGER`, `STAFF: [nama]`, `OPERATOR: [nama]`, `GATEWAY: MIDTRANS`), `reasonCode`, `reasonNote`, dan catatan.
- **Auto-Backfill Legacy Booking**: Modul `lib/booking-history.ts` secara cerdas menginjeksi log riwayat pada pesanan lama yang belum memiliki rekaman saat query dilakukan, memastikan linimasa UI tidak pernah kosong.
- **Pembaruan Validasi Staf Terpadu (`POST /api/bookings/verification`)**: Mengakomodasi skema ganda (`Booking` + `Ticket` + riwayat masing-masing). Memvalidasi status tiket (`ACTIVE`) dan status booking (`PAID` / `CHECKED_IN`), melakukan transisi atomik tiket ke `USED` dan booking ke `BOARDING`, serta mencatat riwayat pada `BookingHistory` dan `TicketHistory`.
- **Terminal Verifikasi Staf Modern (`/tiket/verifikasi`)**: Antarmuka responsif bagi staf terminal dengan fitur auto-lookup, badge indikator validasi real-time, rincian jadwal perjalanan bus & penumpang, daftar tiket individual dengan riwayat status tiket, linimasa audit trail `BookingHistory`, serta tombol aksi verifikasi boarding instan.



