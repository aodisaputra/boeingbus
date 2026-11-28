# Refund Pemesanan

Refund hanya untuk booking berstatus `PAID` atau `CHECKED_IN`.

## Aturan
- Refund selalu untuk seluruh booking dan seluruh tiket.
- Tidak ada partial refund.
- Tidak ada status proses atau gagal refund.
- Status akhir booking: `REFUNDED`.
- Status akhir tiket: `CANCELLED` dengan payment status `REFUNDED`.
- Kursi dikembalikan.
- Alasan refund wajib diisi.
- Tidak ada panggilan refund ke payment gateway; refund dianggap selesai saat diproses.

## Alur
1. Operator membuka booking `PAID`/`CHECKED_IN`.
2. Pilih **Refund Pemesanan**.
3. Isi kategori alasan dan catatan bila diperlukan.
4. Konfirmasi.
5. Sistem langsung memproses seluruh tiket dan booking menjadi `REFUNDED`.

## Endpoint
- `POST /api/bookings/[id]/refund`
- Body: `reasonCode`, `reasonNote`
