# Penanganan Notifikasi Webhook Midtrans

Dokumen ini menjelaskan penanganan webhook Midtrans untuk pembayaran dan refund.

> Booking manual `QRIS_STATIC` tidak melalui webhook. Lihat [manual-booking-static-qris.md](../business-logic/manual-booking-static-qris.md).

---

## 🛡️ Verifikasi Signature

Rumus:

```text
SHA512(order_id + status_code + gross_amount + MIDTRANS_SIGNATURE_SECRET_KEY)
```

Implementasi: `verifyMidtransSignature()` di `lib/midtrans.ts`.

- Signature tidak valid → HTTP `403`.
- Setiap notifikasi disimpan di `PaymentWebhookEvent` beserta status `signatureValid`.
- Jika `MIDTRANS_SIGNATURE_SECRET_KEY` kosong, verifikasi memakai `MIDTRANS_SERVER_KEY` untuk kompatibilitas key lama.

### Troubleshooting 403

Jika webhook menerima `403`:

1. Periksa `PaymentWebhookEvent` terbaru.
2. Jika `signatureValid=false`, Signature Secret Key tidak cocok.
3. Pastikan `MIDTRANS_SIGNATURE_SECRET_KEY` sama dengan **Signature Secret Key** pada Midtrans Dashboard.
4. Sejak 28 Oktober 2026, Server Key dan Signature Secret Key adalah key yang berbeda.
5. Pastikan environment sama: Sandbox dengan Sandbox, Production dengan Production.
6. Restart proses Node setelah mengubah environment.
7. Test Notification Midtrans akan menghasilkan `200` dengan pesan “Pesanan sudah tidak tersedia” karena bukan booking asli.

### Troubleshooting Checkout QRIS Gagal

Jika `POST /api/bookings` gagal:

- `502` / `MIDTRANS_CONFIG_INVALID`: Server Key tidak cocok dengan environment. Sandbox wajib memakai key berprefix `SB-Mid-server-` dengan `MIDTRANS_IS_PRODUCTION=false`.
- `502` / `MIDTRANS_SERVER_KEY_INVALID`: Midtrans menolak autentikasi. Pastikan `MIDTRANS_SERVER_KEY` adalah **Server Key** yang punya permission Core API, bukan Signature Secret Key.
- `502` / `MIDTRANS_PAYMENT_NOT_ACTIVATED`: QRIS belum aktif untuk merchant tersebut.
- `502` / `MIDTRANS_CHARGE_REJECTED`: Midtrans menolak transaksi. Periksa `midtransStatusMessage` pada log server.
- `503` / `MIDTRANS_UNAVAILABLE`: koneksi ke Midtrans gagal.
- `504` / `MIDTRANS_TIMEOUT`: Midtrans tidak merespons sebelum batas waktu.

Jika booking gagal, lock kursi dari `/api/schedules/[id]/seats/lock` dilepas otomatis oleh server dan client. Lock hanya dipertahankan jika booking berhasil dibuat.

---

## 🚦 Status Transaksi

Endpoint: `POST /api/payments/midtrans-webhook`

### `settlement` / `capture`
- Jika booking `PENDING`/`CONFIRMED` dan belum melewati `expiredAt`:
  - Status menjadi `PAID`.
  - Kursi **tidak** dikurangi lagi karena sudah dikunci saat `CONFIRMED`.
  - Tiket diterbitkan.
- Jika booking sudah `PAID`: idempotent, tiket dipastikan ada.
- Jika pembayaran masuk setelah `expiredAt`:
  - Booking diubah `EXPIRED`.
  - Refund otomatis diminta ke Midtrans.
- Jika booking `EXPIRED`/`CANCELLED` lalu settlement datang:
  - Refund otomatis diminta.

### `expire`
- `PENDING`/`CONFIRMED` → `EXPIRED`.
- Kursi dikembalikan berdasarkan assignment `ScheduleSeat` milik booking.
- Alasan: `PAYMENT_TIMEOUT`.

### `cancel` / `deny`
- `WAITING`/`CONFIRMED`/`PENDING` → `CANCELLED`.
- Alasan: `GATEWAY_CANCELLED`.
- Kursi dikembalikan jika terkunci.

### `refund` / `partial_refund`
- `REFUND_PROCESSING`/`REFUND_FAILED` → `REFUNDED`.
- Refund yang dilakukan di luar aplikasi pada booking `PAID`/`CHECKED_IN` juga disinkronkan.
- Saat `REFUNDED`:
  - Kursi dikembalikan.
  - Tiket aktif dibatalkan.
  - Riwayat dicatat.

---

## ⚡ Idempotensi

- Settlement berulang tidak mengurangi kursi dua kali.
- Refund berulang tidak mengembalikan kursi dua kali karena assignment `ScheduleSeat` sudah dilepas.
- Conditional update status mencegah race condition.
- `BookingHistory` mencatat alasan dan aktor.

---

## 📋 Status Definition Ringkas

| Status | Aksi Webhook |
| :--- | :--- |
| `PENDING` | Menunggu settlement / expire / cancel |
| `PAID` | Settlement idempotent |
| `EXPIRED` | Settlement → auto refund |
| `CANCELLED` | Settlement → auto refund |
| `REFUND_PROCESSING` | Refund notification → `REFUNDED` |
| `REFUND_FAILED` | Refund notification → `REFUNDED` |

Detail refund: [refund.md](./refund.md).
