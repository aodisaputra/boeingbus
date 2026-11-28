# BoeingBus Design Guidelines

Panduan ini menjadi acuan tampilan dan pengalaman pengguna BoeingBus. Fokus utama: **putih, hitam, dan hijau** sebagai identitas utama, dengan aksen warna armada secukupnya.

---

## 1. Prinsip Desain

1. **Jelas sebelum dekoratif** — informasi rute, jadwal, harga, dan status harus mudah dipindai.
2. **Satu langkah utama per layar** — setiap halaman memiliki CTA utama yang jelas.
3. **Tenang dan terpercaya** — warna netral, ruang lega, dan teks ringkas.
4. **Mobile first** — mayoritas pemesan menggunakan ponsel.
5. **Aman** — data pemesan tidak ditampilkan di area publik tanpa kode booking.

---

## 2. Palet Warna

| Peran | Warna | Contoh Penggunaan |
| :--- | :--- | :--- |
| Primary dark | Hitam `#050505` | Teks utama, tombol utama, footer |
| Primary light | Putih `#FFFFFF` | Background, kartu, dialog |
| Brand green | Hijau `green-600`–`green-900` | CTA, badge, ikon, highlight |
| Neutral | `gray-50`–`gray-700` | Border, teks sekunder, background section |
| Accent warm | Merah/oranye dari armada | Badge armada, status hampir habis, aksen kecil |
| Success | Hijau | Status PAID / berhasil |
| Warning | Amber | Menunggu konfirmasi/pembayaran |
| Danger | Merah | Gagal, refund, sold out |

Aturan:
- Aksen merah/oranye **maksimal 10%** dari satu layar.
- Jangan memakai merah sebagai warna CTA utama.
- Kontras teks minimal WCAG AA.

---

## 3. Tipografi

- Font: sistem sans-serif (Tailwind default).
- Heading utama: `text-4xl`–`text-6xl`, `font-semibold`, `tracking-tight`.
- Heading section: `text-2xl`–`text-4xl`.
- Body: `text-sm`–`text-base`, `leading-relaxed`.
- Label kecil: `text-[10px]`–`text-xs`, uppercase + tracking lebar.
- Angka penting (harga, waktu, kode): `font-mono` atau `font-semibold`.

---

## 4. Spacing, Radius, Shadow

- Container utama: `max-w-6xl` atau `max-w-7xl`.
- Padding horizontal mobile: `px-4`; desktop: `px-6`.
- Jarak antar section: `py-12`–`py-20`.
- Radius kartu: `rounded-2xl`; hero/dialog besar: `rounded-3xl`.
- Shadow: halus (`shadow-sm`/`shadow-md`), hindari shadow gelap di area putih.
- Border: `border-gray-200`; border aktif: `border-green-600`.

---

## 5. Komponen

### Tombol
- Primer dashboard: gradient hijau brand, teks putih.
- Sekunder: putih dengan border abu-abu dan hover hijau lembut.
- Destruktif: merah, hanya untuk cancel/refund.
- Tinggi minimal 44px untuk target sentuh; aksi tabel minimal 36px.
- Selalu punya state hover, focus, disabled, dan loading.
- Gunakan komponen `Button` bersama; jangan membuat style tombol baru per halaman.

### Kartu Jadwal
- Tampilkan rute, tanggal, jam, durasi, operator, armada, fasilitas, harga, kursi.
- Badge “Hampir habis” warna amber/merah.
- Seluruh kartu dapat diklik, dengan CTA “Pilih Jadwal”.

### Dashboard Master Data
- Setiap master data menyediakan **table view** dan **card view**.
- Toolbar memuat search, filter, refresh, dan view toggle dengan tinggi `h-10`.
- Gunakan `Select`, `Input`, dan `Button` shadcn agar filter konsisten.
- Pagination memakai tombol dan radius yang sama dengan komponen dashboard lain.
- Data terbaru tampil di atas (`createdAt DESC`).

### Pengaturan Akun & PDF
- Halaman `/settings` memisahkan profil dan password.
- Tombol aksi PDF: Lihat PDF, Unduh PDF, Kirim WhatsApp (manual).
- PDF A4 dengan header brand, data booking, dan blok tiket + QR.

### Form
- Gunakan komponen shadcn (`Input`, `Select`, `Checkbox`, `RadioGroup`, `Slider`, `Calendar`, `Button`) untuk halaman Landing, Schedules, dan Checkout.
- Tanggal memakai `Popover` + `Calendar`, bukan input tanggal HTML mentah.
- Label selalu terlihat.
- Validasi inline di bawah field.
- Error memakai warna merah + teks jelas.
- Input penting memakai `inputMode` yang sesuai.
- Jangan hanya mengandalkan tombol disabled untuk menjelaskan error.
- Saat request berjalan, tampilkan loading pada tombol dan overlay dialog; jangan biarkan aksi ganda.

### Dialog
- Maksimal `max-w-md`–`max-w-2xl`.
- Selalu punya tombol tutup dan aksi utama.
- Gunakan ringkasan singkat sebelum aksi berisiko.
- Gunakan komponen `Dialog` custom untuk seluruh dialog aplikasi, bukan dialog shadcn.
- Gunakan animasi `motion` scale dari tengah dengan keyframe elastic yang stabil.
- Konfirmasi hapus memakai `ConfirmDialog` custom.
- Saat request server berjalan, dialog wajib `busy`: backdrop, Escape, tombol tutup, dan isi dialog tidak dapat diintervensi.
- Backdrop dan Escape tidak menutup dialog; penutupan hanya lewat tombol/icon.
- Tampilkan overlay loading dengan label aksi yang sedang diproses.
- Warna close button, ring, dan hover mengikuti hijau brand.

### Countdown
- Format wajib: **Hari / Jam / Menit / Detik**.
- Digunakan pada status WAITING dan PENDING.
- Warna amber untuk waktu, merah saat habis.

---

## 6. Gambar

- Gunakan `next/image`.
- Hero: `priority`, aspect ratio stabil.
- Section armada ditampilkan terpisah: E-Boeing untuk tiket BoeingBus dan Duta Maharitas untuk promosi sewa.
- Alt text harus deskriptif dan menyebut armada.
- Jangan memakai gambar QRIS di landing page.
- Gambar yang tersedia:
  - `public/assets/images/bb_unit.jpeg` — E-Boeing.
  - `public/assets/images/mhb_unit.jpeg` — Duta Maharitas.
- Jangan menggabungkan kedua armada dalam satu galeri/carousel.
- E-Boeing memakai CTA tiket; Duta Maharitas memakai CTA konsultasi sewa.

---

## 7. Motion

- Durasi 0.2–0.6 detik.
- Gunakan fade/slide halus.
- Hindari animasi berulang yang mengganggu.
- Hormati `prefers-reduced-motion` pada komponen kritis.
- Countdown diperbarui setiap detik tanpa animasi berlebihan.
- Gunakan animasi masuk yang halus pada section armada tanpa auto-scroll gabungan.

---

## 8. Aksesibilitas

- Semua input punya label.
- Tombol ikon punya `aria-label`.
- Fokus keyboard terlihat.
- Kontras teks minimal 4.5:1.
- Jangan gunakan warna saja untuk menyampaikan status; sertakan teks.
- Dialog dapat ditutup dengan keyboard saat tidak ada proses server yang berjalan.

---

## 9. SEO & Copywriting

- Satu `h1` per halaman.
- Heading berurutan dan deskriptif.
- Deskripsi ringkas, hindari klaim tanpa bukti.
- Sertakan CTA dan informasi kontak.
- Gunakan metadata, Open Graph, JSON-LD, `robots.txt`, `sitemap.xml`, dan `llms.txt`.
- Halaman transaksi seperti `/tiket` diberi `noindex`.

---

## 10. Privasi Data

- Jangan menampilkan form check-in atau status tiket di landing page.
- Akses tiket hanya melalui `/tiket?code=KODE_BOOKING`.
- Jangan menampilkan nomor telepon/identitas pemesan di halaman publik.
- Dashboard dan API tetap membutuhkan autentikasi.

---

## 11. Do / Don't

| Do | Don't |
| :--- | :--- |
| Gunakan putih/hitam/hijau konsisten | Memakai banyak warna aksen sekaligus |
| Tampilkan status dengan teks + warna | Hanya mengandalkan warna |
| Beri CTA jelas di setiap section | Menumpuk banyak tombol setara |
| Gunakan data jadwal live | Menulis rute/harga yang tidak tersedia |
| Uji mobile dan keyboard | Mengabaikan state loading/error |
