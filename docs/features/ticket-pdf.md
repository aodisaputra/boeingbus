# PDF Tiket Booking

PDF dibuat on-demand dan dapat dibuka dari dashboard maupun setelah pembayaran
berhasil. Satu booking menghasilkan satu file PDF berisi seluruh penumpang dan
tiket.

## Akses
- Hanya booking berstatus `PAID`.
- Booking yang dibatalkan atau sedang/sudah refund tidak dapat mengakses PDF.

## Isi PDF
- Format A4 portrait, satu halaman per booking.
- Desain minimalis table-based.
- Ringkasan perjalanan: rute, pemesan, keberangkatan, tiba, armada, jumlah penumpang.
- Tabel tiket: nomor, nama penumpang, kursi, kode tiket, status tiket, status pembayaran, kode booking. Tanpa QR.
- Footer waktu tiket dibuat.
- Tanpa navigation bar/top bar, aturan panjang, atau whitespace berlebih.

## Endpoint
- `GET /api/bookings/[id]/pdf` → tampilkan PDF.
- `GET /api/bookings/[id]/pdf?download=1` → unduh PDF.

Akses:
- `ADM` atau `OPT` melalui sesi dashboard, atau
- publik dengan `?token=...` dari booking access token yang valid.
- Booking access token berlaku 30 menit dan diperbarui saat status booking dicek.
- Kode booking saja tidak cukup untuk membuka PDF.

## Pengiriman
- Setelah pembayaran berhasil, pengguna mendapat tombol **Lihat Tiket PDF** dan **Unduh Tiket PDF**.
- Tombol PDF di halaman tiket juga menggunakan access token.
- Tombol **Kirim WhatsApp** membuka chat ke kontak utama.
- File PDF dilampirkan manual oleh operator.
- Belum ada auto-send karena gateway WhatsApp belum tersedia.

## Batasan
- PDF dibuat on-demand.
- Data sensitif tidak boleh dibagikan tanpa persetujuan pemesan.
