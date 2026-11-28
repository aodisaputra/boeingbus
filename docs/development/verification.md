# Standar Verifikasi Proyek

Dokumen ini adalah acuan verifikasi untuk developer dan AI Agent di proyek **BoeingBus**.

---

## ✅ Gate Verifikasi Rutin

Verifikasi rutin **cukup**:

1. **Build**
   ```bash
   npm run build
   ```
2. **Smoke test** pada fitur yang berubah.

Tidak perlu menjalankan linting atau typecheck terpisah sebagai bagian dari verifikasi rutin.

> `next build` sudah menjalankan pemeriksaan TypeScript. `npx tsc --noEmit` hanya dipakai jika sedang men-debug masalah tipe secara khusus.

---

## 🏗️ Build

Build dianggap gagal jika:

- Compile error.
- Type error dari Next.js.
- Route/page gagal digenerate.
- Build worker berhenti karena artefak `.next` korup.

Jika build gagal karena artefak `.next` korup:

```bash
rm -rf .next
npm run build
```

---

## 🧪 Smoke Test Minimum

Sesuaikan dengan area yang berubah, tetapi minimal periksa:

### Halaman Publik
- `/` — landing page tampil, section E-Boeing dan Duta Maharitas terpisah.
- `/jadwal` — daftar jadwal tampil dan filter tidak error.
- `/jadwal/[id]` — checkout dapat dibuka.
- `/robots.txt`, `/sitemap.xml`, `/llms.txt` — dapat diakses.

### Alur Booking
- Pencarian jadwal dengan kota/tanggal.
- Checkout multi-penumpang (nama + HP, penumpang pertama kontak utama).
- Tiket terbit saat booking dibuat untuk setiap passenger.
- Validasi form checkout.
- Pembuatan booking manual/Midtrans sesuai feature flag.
- Status `WAITING` / `PENDING` / `PAID` / `REFUNDED` / `EXPIRED`.
- Countdown Hari/Jam/Menit/Detik.
- Self check-in per tiket, H-2 sampai keberangkatan.
- Boarding per penumpang oleh staff yang ditugaskan.
- Refund dilakukan untuk seluruh tiket; booking menjadi `REFUNDED`.
- PDF menampilkan seluruh passenger dan status tiket.
- Activity Log mencatat aksi kritis dan login.
- Schedule `OPEN/CLOSED` dan `tripStatus`.

### Autentikasi & Dashboard
- `/masuk` dapat dibuka.
- `/dasbor` tanpa sesi diarahkan ke signin.
- Role `STAFF` diarahkan ke halaman verifikasi.
- OPT tidak melihat Users/Roles.
- `/dasbor/pengaturan` dapat dibuka ADM/OPT; profil, HP, password, dan 2FA dapat diubah.
- `/settings` dan `/dasbor/keamanan` redirect ke `/dasbor/pengaturan`.
- Sidebar collapse/expand, ikon, dan account card kanan atas berfungsi.
- Menu Activity Log hanya terlihat untuk ADM/OPT.
- Landing menampilkan operator dari `/api/operators`.
- Halaman dashboard yang berubah dapat dimuat.
- Detail booking menampilkan passenger, tiket, history, dan status pembayaran.
- PDF tiket dapat dilihat/diunduh dari dashboard.
- Schedule dapat diatur `OPEN/CLOSED`, staff assignment, dan `tripStatus`.

### API
- `GET /api/cities`
- `GET /api/schedules`
- Endpoint lain yang secara langsung berubah.

### UI/Responsif
- Mobile, tablet, dan desktop.
- Form, tombol, dialog, dan state loading/error.
- Tidak ada teks/tombol yang sudah dihapus muncul kembali.

---

## 🧪 Smoke Test WAITING v5

```bash
npx tsx prisma/seeds/smoke-waiting-v5.ts
```

Memastikan `WAITING` tidak menahan kursi, preference tersimpan, dan kursi baru dikunci saat confirm.

---

## 🧪 Smoke Test Kursi v4

```bash
npx tsx prisma/seeds/migrate-seat-layout-v4.ts
npx tsx prisma/seeds/smoke-seat-v4.ts
```

Menguji snapshot kursi, isolasi perubahan master bus, double-lock, booking,
pembayaran, refund per kursi, dan status `AVAILABLE/BOOKED`.

Output sukses: `SMOKE_SEAT_V4_OK`.

---

## 🧪 Smoke Test Otomatis v3

```bash
npx tsx prisma/seeds/smoke-v3.ts
```

Script membuat data sementara, lalu menguji:

1. Booking 2 passenger.
2. Penerbitan 2 tiket.
3. Pembayaran tiket.
4. Lock kursi per tiket.
5. Self check-in tiket pertama.
6. Boarding tiket kedua.
7. Refund manual tiket pertama.
8. Booking menjadi `REFUNDED`.
9. Cleanup data uji.

Output sukses: `SMOKE_V3_OK`.

---

## 📋 Format Laporan Verifikasi

Laporan singkat minimal berisi:

- Perintah build yang dijalankan.
- Status build: sukses/gagal.
- Daftar smoke test yang dijalankan.
- Catatan kegagalan, risiko, atau bagian yang tidak dapat diuji.

Contoh:

```text
Build: npm run build — sukses
Smoke test:
- / 200, section E-Boeing dan Duta Maharitas tampil
- /jadwal 200, filter tanggal berfungsi
- Checkout validasi form berfungsi
Catatan: Refund Midtrans nyata belum diuji tanpa transaksi sandbox.
```

---

## 🚫 Linting

- Linting **tidak dijalankan** sebagai gate rutin.
- Jalankan lint hanya jika diminta eksplisit atau sedang men-debug konfigurasi lint.
- Kegagalan lint bukan alasan untuk menahan perubahan jika build dan smoke test sudah lolos.
