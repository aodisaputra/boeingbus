# Booking Manual & Pembayaran QRIS Statis

Dokumen ini menjelaskan alur manual tanpa pembayaran online Midtrans.

> **Catatan:** Checkout publik sekarang hanya mendukung QRIS Midtrans. Booking manual dibuat oleh admin/operator melalui dashboard dan `POST /api/bookings/manual`, bukan dari halaman checkout pembeli. Alur QRIS statis di bawah dipertahankan sebagai referensi legacy.

---

## 🎯 Alur

```mermaid
sequenceDiagram
    actor P as Pemesan
    participant UI as BoeingBus UI
    participant API as /api/bookings
    participant OP as Operator
    participant DB as Database

    P->>UI: Isi data + pilih Booking + QRIS Statis
    UI->>API: POST /api/bookings (paymentMode=manual, captcha)
    API->>DB: Buat Booking WAITING (expiredAt +24 jam)
    API-->>UI: Booking + kontak operator
    UI-->>P: Menunggu konfirmasi operator
    P->>OP: Hubungi operator via WhatsApp
    OP->>DB: PUT /api/bookings/:id status=CONFIRMED
    DB->>DB: Kunci kursi + otomatis PENDING (+1 jam)
    P->>UI: Cek status → QRIS statis tampil
    P->>OP: Bayar QRIS statis + kirim bukti
    OP->>DB: PUT /api/bookings/:id status=PAID
    DB-->>OP: Tiket diterbitkan
    P->>UI: Buka e-ticket
```

---

## 1. Booking Dibuat (`WAITING`)

| Field | Nilai |
| :--- | :--- |
| `status` | `WAITING` |
| `expiredAt` | `now + 24 jam` |
| `paymentMethod` | `QRIS_STATIC` |
| `paymentRef` | `null` |
| `statusNote` | `Menunggu konfirmasi operator.` |

- Kursi **tidak dikunci**.
- QRIS statis **belum ditampilkan**.
- Pemesan diarahkan menghubungi operator via WhatsApp.
- Jika 24 jam tidak dikonfirmasi → data **dihapus permanen**.

---

## 2. Operator Konfirmasi (`CONFIRMED` → `PENDING`)

Saat operator mengubah `WAITING → CONFIRMED`:

1. Kursi dikunci melalui assignment `ScheduleSeat` dan `seat_available` dihitung ulang.
2. `confirmedAt` diisi.
3. Sistem mencatat `CONFIRMED`.
4. Sistem otomatis mengubah status ke `PENDING`.
5. `expiredAt = now + 1 jam`.
6. Alasan: `WAITING_QRIS_STATIC_PAYMENT`.

Status akhir yang dilihat pemesan: **`PENDING` (Menunggu Pembayaran)**.

---

## 3. Pembayaran (`PENDING`)

- QRIS statis: `public/assets/images/qris_payment.jpeg`.
- Nominal dan kode booking ditampilkan.
- Batas pembayaran 1 jam.
- Pemesan membayar dan mengirim bukti ke operator.
- Jika melewati batas → `EXPIRED`, kursi dikembalikan.

---

## 4. Validasi Operator (`PAID`)

- Operator mengisi:
  - Metode pembayaran (`QRIS`, `CASH`, `TRANSFER`, dll.).
  - Referensi pembayaran.
  - Catatan.
- Kursi **tidak berubah** (sudah dikunci).
- Tiket individual diterbitkan otomatis.

---

## 5. Pembatalan / Refund

- Pembatalan manual: status `CANCELLED` + alasan wajib.
- Kursi dikembalikan jika sudah terkunci.
- Refund `REFUND_*` tersedia untuk QRIS statis, cash, dan transfer.
- Alur manual:
  1. Operator memilih **Refund** dan kategori alasan.
  2. Refund diproses untuk seluruh booking.
  3. Operator mengirim dana di luar sistem.
  4. Operator menandai **Tandai Selesai** → `REFUNDED`, kursi kembali dan tiket batal.
  5. Status langsung menjadi `REFUNDED`, kursi dikembalikan, dan tiket dibatalkan.
  6. Refund gagal dapat di-retry.
- Refund Midtrans tetap memakai API/webhook Midtrans.
- Detail: [refund.md](../payment-midtrans/refund.md).

---

## 6. Kontak Operator

- Nomor WhatsApp disimpan di `User.phoneNumber`.
- Dapat diubah Admin melalui halaman **Users** atau operator sendiri melalui **Pengaturan Akun** (`/settings`).
- Fallback: `NEXT_PUBLIC_OPERATOR_WHATSAPP`.
- Pesan WhatsApp otomatis berisi kode booking, nama, rute, jadwal, jumlah penumpang, dan total.

---

## 7. Captcha

Pembuatan booking manual dilindungi Cloudflare Turnstile. Status `PENDING` dan seterusnya dapat dicek menggunakan `accessToken` tanpa captcha berulang.
