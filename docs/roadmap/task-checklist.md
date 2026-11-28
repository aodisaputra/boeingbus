# Daftar Tugas & Panduan Implementasi (Task Checklist)

Dokumen ini adalah rekam jejak pelaksanaan integrasi **Midtrans QRIS Sandbox** pada sistem **BoeingBus**.

---

## 📋 Checklist Eksekusi & Status Implementasi

### Tahap 1: Konfigurasi Lingkungan (Environment Setup)
- [x] Variabel lingkungan Midtrans ditambahkan ke `.env` (`MIDTRANS_SERVER_KEY`, `MIDTRANS_CLIENT_KEY`, dll.).
- [x] File `.env.example` telah dibuat sebagai acuan kredensial bagi developer lain.

---

### Tahap 2: Pembuatan Modul Integrasi Midtrans (`lib/midtrans.ts`)
- [x] File `lib/midtrans.ts` telah dibuat.
- [x] Fungsi `createQrisTransaction` telah diimplementasikan:
  - Mengirim request ke Core API Sandbox `/v2/charge` dengan `payment_type: "qris"`.
  - Menggunakan otentikasi HTTP Basic Auth dengan `MIDTRANS_SERVER_KEY`.
  - Mengembalikan `transactionId`, `orderId`, `grossAmount`, `qrString`, dan `qrCodeUrl`.
  - Menyediakan fallback sandbox mock yang realistis jika Server Key belum diisi.
- [x] Fungsi verifikasi signature key SHA-512 `verifyMidtransSignature` telah diimplementasikan.
- [x] Fungsi atomik `settleBookingPayment` telah diimplementasikan untuk menangani *race condition* kursi dan penyesuaian status `PAID`.

---

### Tahap 3: Modifikasi Endpoint Booking (`app/api/bookings/route.ts`)
- [x] Pada handler `POST /api/bookings`:
  1. Validasi jadwal aktif dan sisa kursi armada (`seat_available >= passengerCount`).
  2. Perhitungan tarif total dihitung langsung oleh server (`schedule.price * passengerCount`).
  3. Memanggil `createQrisTransaction` untuk menerbitkan transaksi QRIS.
  4. Menyimpan record booking melalui transisi `CONFIRMED → PENDING`, `paymentProvider = "MIDTRANS"`, `paymentMethod = "QRIS"`, `paymentRef = transactionId`.
  5. Mengembalikan data pesanan dan rincian QRIS ke klien.

---

### Tahap 4: Pembuatan Webhook Listener (`app/api/payments/midtrans-webhook/route.ts`)
- [x] File `app/api/payments/midtrans-webhook/route.ts` telah dibuat.
- [x] Verifikasi Signature Key SHA-512 Midtrans sebelum pemrosesan.
- [x] Penanganan status `settlement` & `capture`:
  - Validasi tarif yang dibayarkan harus persis sama dengan tagihan tiket.
  - Pengecekan idempotensi (mencegah double payment dan double decrement).
  - Pengurangan kuota kursi secara atomik (`decrement: totalPeople`).
  - Penonaktifan otomatis jadwal jika kursi habis (`seat_available <= 0`).
  - Pembatalan otomatis dengan alasan refund jika kursi habis akibat perebutan transaksi bersamaan.
- [x] Penanganan status `expire`, `cancel`, dan `deny`.
- [x] Respon HTTP 200 `{ message: "OK" }` ke server Midtrans.

---

### Tahap 5: Pembaruan Antarmuka Checkout (`app/(main)/jadwal/[id]/page.tsx`)
- [x] Validasi ketersediaan kursi di formulir: Banner peringatan *Sold Out* dan penonaktifan tombol pesan jika kursi habis.
- [x] Dialog pembayaran interaktif QRIS Midtrans:
  - Tampilan gambar QR Code QRIS resmi dari Midtrans.
  - Tombol salin kode `qrString` untuk pengujian di simulator Sandbox.
  - Tautan langsung ke Midtrans QRIS Simulator.
  - Countdown timer mengikuti `PAYMENT_EXPIRY_MINUTES` (default 60 menit).
  - Polling berkala (3.5 detik) ke `/api/bookings/status`.
  - Tombol "Cek Status Pembayaran" dan tombol "Simulasi Bayar Cepat (Sandbox Test)" untuk verifikasi instan di lingkungan lokal.
- [x] Animasi dan tampilan sukses instan saat status menjadi `PAID` dengan tombol langsung ke E-Ticket.

---

### Tahap 6: Pengujian End-to-End dengan Simulator Sandbox
- [ ] Daftarkan URL webhook publik (misalnya via ngrok: `npx ngrok http 3000`) di Dashboard Midtrans Sandbox.
- [ ] Lakukan pemesanan tiket pada aplikasi, scan QRIS atau salin `qrString` ke [Midtrans QRIS Simulator](https://simulator.sandbox.midtrans.com/qris/index).
- [ ] Verifikasi pengurangan kursi pada database dan ketersediaan e-ticket.

---

### Tahap 7: Fitur Ticket Management, QR Code, & TicketHistory
- [x] Penambahan Enum `TicketStatus` (`ACTIVE`, `USED`, `CANCELLED`) serta model `Ticket` dan `TicketHistory` pada Prisma Schema (`prisma/schema.prisma`).
- [x] Sinkronisasi database MySQL dengan `prisma db push` dan pembaharuan Prisma Client (`prisma generate`).
- [x] Modul `lib/tiket.ts`:
  - Format kode tiket unik terstandarisasi `TKT-${bookingCode}-${index}`.
  - Helper generate QR Code base64 dan pembuatan payload identitas tiket.
  - Fungsi penerbitan otomatis tiket yang idempotent (`generateTicketsForBooking`).
  - Fungsi validasi backend tiket dan QR Code (`validateTicket`).
  - Fungsi check-in atomik terlindungi dari race condition / request bersamaan (`checkInTicketAtomic`).
  - Fungsi pembatalan tiket otomatis jika booking dibatalkan (`cancelTicketsForBooking`).
- [x] Integrasi siklus hidup pembayaran:
  - Pembuatan tiket otomatis terhubung langsung pada `settleBookingPayment` (`lib/midtrans.ts`).
  - Pembuatan tiket otomatis terhubung pada manual approval operator di `app/api/bookings/[id]/route.ts`.
- [x] Pembuatan Route Handlers:
  - `POST /api/tickets/validate`: Validasi tiket & QR Code di backend.
  - `POST /api/tickets/check-in`: Eksekusi check-in individual yang *concurrency-safe*.
  - `GET /api/tickets/[code]`: Rincian tiket tunggal beserta seluruh riwayat status.
  - Pembaruan `POST /api/bookings/check-in`: Dukungan format kode tiket dan kode booking dengan pencatatan `TicketHistory`.
  - Pembaruan `POST /api/bookings/status`: Menyertakan tiket dan riwayat status ke antarmuka.
- [x] Pembaruan antarmuka E-Ticket (`app/(main)/tiket/page.tsx`):
  - Daftar kartu tiket individual untuk setiap penumpang (`totalPeople`).
  - Render QR Code dinamis untuk scan gerbang bus.
  - Tombol Check-In Mandiri dengan feedback toast dan status reaktif.
  - Panel log riwayat status tiket (*Ticket History*) lengkap dengan tanggal, waktu, aktor, dan keterangan.

---

### Tahap 8F: Dashboard Shared, Settings, Booking Detail & PDF
- [x] Shared data multi-operator tanpa filter owner.
- [x] RBAC ADM/OPT dan sidebar berbasis role code.
- [x] `User.fullName`, halaman `/settings`, API profil/password.
- [x] Landing daftar operator dari `/api/operators`.
- [x] Card view, search, pagination, refresh pada master data.
- [x] Urutan data createdAt DESC.
- [x] Detail booking + BookingHistory + TicketHistory.
- [x] PDF satu file untuk semua tiket dan tombol lihat/unduh/WhatsApp.
- [x] Payment methods QRIS/CASH/TRANSFER.
- [x] Reason dropdown menampilkan kode.

### Tahap 8E: Landing Duta Maharitas & Refund Manual
- [x] Pisahkan section E-Boeing (tiket) dan Duta Maharitas (sewa).
- [x] CTA WhatsApp sewa Duta Maharitas via `NEXT_PUBLIC_MAHARITAS_WHATSAPP`.
- [x] FAQ penumpang non-teknis tanpa perbandingan QRIS.
- [x] Refund manual untuk QRIS statis, cash, dan transfer.
- [x] Endpoint `refund/complete` dan `refund/fail`.
- [x] UI kelola refund manual: Tandai Selesai / Tandai Gagal / Proses Ulang.
- [x] Dokumentasi refund manual dan landing.

### Tahap 8D: Landing, Jadwal, Checkout & Design System
- [x] Landing page menggunakan `bb_unit.jpeg` dan `mhb_unit.jpeg`, tanpa gambar QRIS.
- [x] Landing page: hero, pencarian, rute live, galeri armada, cara pesan, FAQ, CTA, jam WITA live.
- [x] Hapus akses check-in/status dari landing, navbar, dan footer.
- [x] SEO metadata, JSON-LD, robots, sitemap, `llms.txt`, `noindex` halaman tiket.
- [x] Filter & validasi halaman jadwal, termasuk filter tanggal WITA dan scope dashboard.
- [x] Checkout: stepper, validasi inline, ringkasan, countdown Hari/Jam/Menit/Detik.
- [x] Design guideline di `docs/design/design-guidelines.md`.

### Tahap 8A-2: State Machine Baru, Seat Lock & Refund Midtrans
- [x] Enum `BookingStatus` baru dan field `seatsReserved`, reason, refund.
- [x] Migrasi PENDING lama ke WAITING/PENDING dan backfill `seatsReserved` (`npm run migrate:status-v2`).
- [x] WAITING 24 jam dihapus; PENDING 1 jam menjadi EXPIRED.
- [x] Kursi dikunci saat CONFIRMED dan dikembalikan saat CANCELLED/EXPIRED/REFUNDED.
- [x] Standardisasi alasan PENDING/CANCELLED/REFUND_*.
- [x] Endpoint refund Midtrans + sync status.
- [x] Webhook refund & late payment auto-refund.
- [x] UI status baru, reason dropdown, refund/retry/sync.
- [x] Dokumentasi state machine, reasons, dan refund.

### Tahap 8A: Booking Manual, QRIS Statis & Kontak Operator
- [x] Tambah `User.phoneNumber` dan sinkronisasi database.
- [x] Feature flag `NEXT_PUBLIC_ENABLE_MIDTRANS_QRIS`.
- [x] `POST /api/bookings` mendukung `paymentMode=manual|midtrans`.
- [x] Booking manual `WAITING` + `QRIS_STATIC` (24 jam, tanpa kunci kursi), lalu `CONFIRMED` mengunci kursi dan otomatis `PENDING` (1 jam).
- [x] UI checkout: pilihan mode, QRIS statis, WhatsApp operator, countdown.
- [x] Halaman tiket: panel pembayaran manual untuk booking PENDING.
- [x] Operator: `PUT /api/bookings/[id]` menerima `paymentMethod`, `paymentRef`, `notes`.
- [x] Admin/operator dapat mengubah nomor WhatsApp operator.
- [x] WAITING kedaluwarsa dihapus; PENDING/CONFIRMED kedaluwarsa menjadi `EXPIRED`.

### Tahap 8B: Captcha Cloudflare Turnstile
- [x] Helper `lib/turnstile.ts` dan `components/custom/TurnstileWidget.tsx`.
- [x] Captcha pada login (credentials + OTP), signup, booking, check-in, dan status tiket.
- [x] Access token booking HMAC untuk polling/check-in tanpa captcha berulang.
- [x] Dev bypass terkontrol dan production fail-closed.

### Tahap 8C: Export CSV
- [x] Endpoint `GET /api/bookings/export` dengan filter tanggal keberangkatan opsional.
- [x] Hanya booking `PAID`; scope Admin semua, Operator armada sendiri.
- [x] Preview hierarkis per bis → rute → jadwal → pemesan.
- [x] CSV UTF-8 BOM, delimiter `;`, baris datar dengan kolom kelompok.
- [x] Modal export di dashboard bookings dengan tanggal default hari ini dan validasi.

### Tahap 8: Fitur BookingHistory & Pembaruan Validasi Halaman Verifikasi Staf
- [x] Model `BookingHistory` ditambahkan ke `prisma/schema.prisma` berelasi dengan `Booking`.
- [x] Sinkronisasi basis data via `prisma db push` dan pembaharuan Prisma Client (`prisma generate`).
- [x] Modul utilitas `lib/booking-history.ts`:
  - Fungsi `recordBookingHistory`: Mencatat status, action, actor, notes, dan timestamp tanggal-waktu presisi.
  - Fungsi `backfillBookingHistories`: Auto-populasi riwayat kronologis untuk data booking terdahulu.
- [x] Integrasi pencatatan riwayat booking di seluruh titik perubahan status:
  - Pembuatan booking (`PENDING`) di `POST /api/bookings`.
  - Pembayaran terkonfirmasi (`PAID`) di `settleBookingPayment` (`lib/midtrans.ts`) dan manual approval di `PATCH /api/bookings/[id]`.
  - Pembatalan transaksi Midtrans (`CANCELLED`) di webhook Midtrans.
  - Pembatalan manual operator (`CANCELLED`) di `PATCH /api/bookings/[id]`.
  - Check-in mandiri penumpang (`CHECKED_IN`) di `POST /api/bookings/check-in` dan `lib/tiket.ts`.
  - Verifikasi boarding staf terminal (`BOARDING`) di `POST /api/bookings/verification`.
- [x] Pembaruan Endpoint Verifikasi Staf (`POST /api/bookings/verification`):
  - Menerima `bookingCode`, `ticketCode`, atau payload QR code.
  - Validasi menyeluruh terhadap status booking dan tiket (`Booking` + `Ticket` beserta riwayatnya masing-masing).
  - Melakukan transisi status tiket aktif ke `USED` dan status booking ke `BOARDING`.
  - Mencatat riwayat pada `BookingHistory` dan `TicketHistory` dengan identitas petugas (`STAFF: [nama]`).
- [x] Pembaruan Antarmuka Halaman Khusus Staf (`app/(main)/tiket/verifikasi/page.tsx`):
  - Input pencarian kode tiket / booking dengan auto-lookup dan status badge informatif.
  - Ringkasan perjalanan, armada bus, rute kota, dan data kontak pemesan.
  - Daftar tiket penumpang individual lengkap dengan status (`ACTIVE`, `USED`, `CANCELLED`) serta linimasa riwayat status tiket masing-masing.
  - Linimasa riwayat status pemesanan (`BookingHistory`) lengkap dengan tanggal, waktu, aksi, aktor, dan catatan.
  - Tombol aksi verifikasi instan ("Verifikasi & Izinkan Boarding") yang aman dari concurrency.

---

## ✅ Standar Verifikasi

- Gate rutin: `npm run build` + smoke test fitur yang berubah.
- Linting **tidak dijalankan** sebagai bagian dari verifikasi rutin.
- Typecheck terpisah tidak wajib; `next build` sudah memeriksa TypeScript.
- Jika build gagal karena `.next` korup: `rm -rf .next && npm run build`.
- Detail: [verification.md](../development/verification.md).


