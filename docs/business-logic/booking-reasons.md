# Standar Alasan Status Booking

Dokumen ini mendefinisikan kategori alasan yang wajib dipakai pada transisi status tertentu. Konstanta berada di `data/booking-reasons.ts`.

---

## 1. Kewajiban Alasan

| Status | Wajib Alasan |
| :--- | :--- |
| `PENDING` | Ya |
| `CANCELLED` | Ya |
| `REFUNDED` | Ya |
| `EXPIRED` | Alasan sistem `PAYMENT_TIMEOUT` |
| `WAITING` | Alasan sistem `WAITING_OPERATOR_CONFIRMATION` |
| `CONFIRMED` | Tidak |
| `PAID` | Tidak |

Kategori `OTHER` mewajibkan `reasonNote` diisi.

---

## 2. Kategori `PENDING`

| Kode | Label |
| :--- | :--- |
| `WAITING_MIDTRANS_PAYMENT` | Menunggu pembayaran QRIS Midtrans |
| `WAITING_QRIS_STATIC_PAYMENT` | Menunggu pembayaran QRIS statis |
| `WAITING_BANK_TRANSFER_PAYMENT` | Menunggu pembayaran transfer bank |
| `WAITING_CASH_PAYMENT` | Menunggu pembayaran tunai |
| `WAITING_PAYMENT_VERIFICATION` | Menunggu verifikasi bukti pembayaran |
| `OTHER` | Lainnya |

---

## 3. Kategori `CANCELLED`

| Kode | Label |
| :--- | :--- |
| `CUSTOMER_CANCELLED` | Dibatalkan pemesan |
| `OPERATOR_CANCELLED` | Dibatalkan operator |
| `SCHEDULE_CANCELLED` | Jadwal dibatalkan |
| `SEAT_UNAVAILABLE` | Kursi tidak tersedia |
| `DUPLICATE_BOOKING` | Booking duplikat |
| `NO_SHOW` | Penumpang tidak hadir |
| `OTHER` | Lainnya |

---

## 4. Kategori `REFUND_*`

| Kode | Label |
| :--- | :--- |
| `CUSTOMER_REQUEST` | Permintaan pemesan |
| `OPERATOR_CANCELLED` | Pembatalan oleh operator |
| `SCHEDULE_CANCELLED` | Jadwal dibatalkan |
| `SEAT_UNAVAILABLE` | Kursi tidak tersedia |
| `DUPLICATE_PAYMENT` | Pembayaran ganda |
| `OVERPAYMENT` | Kelebihan pembayaran |
| `OTHER` | Lainnya |

---

## 5. Alasan Sistem

Kode berikut tidak muncul di dropdown pemesan/operator, tetapi dicatat pada riwayat:

| Kode | Keterangan |
| :--- | :--- |
| `WAITING_OPERATOR_CONFIRMATION` | Menunggu konfirmasi operator |
| `PAYMENT_TIMEOUT` | Batas waktu pembayaran habis |
| `GATEWAY_CANCELLED` | Dibatalkan payment gateway |
| `SEAT_UNAVAILABLE` | Kursi tidak tersedia |
| `LATE_PAYMENT` | Pembayaran diterima setelah batas waktu |
| `REFUND_GATEWAY_CONFIRMED` | Refund dikonfirmasi payment gateway |

---

## 6. Penyimpanan

- Booking PENDING memakai `Booking.statusNote`.
- Pembatalan memakai `cancelReason`, `cancelReasonCode`, dan `cancelReasonNote`.
- Refund memakai `refundReason`, `refundReasonCode`, dan `refundReasonNote`.
- `BookingHistory.reasonCode` dan `BookingHistory.reasonNote` menyimpan alasan per perubahan status.
