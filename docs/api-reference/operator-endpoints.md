# Referensi API Operator & Admin (Dashboard Endpoints)

Dokumen ini mendokumentasikan API endpoint yang memerlukan sesi autentikasi dan otorisasi dengan peran `OPT` (Operator) atau `ADM` (Administrator).

---

## 1. Daftar Pemesanan (`GET /api/bookings`)
Mengambil seluruh data pemesanan (shared multi-operator). Endpoint ini secara otomatis menjalankan pembersihan tiket pending yang kadaluarsa dan memperbarui status boarding yang telah berangkat.

- **Method**: `GET`
- **URL**: `/api/bookings`
- **Autentikasi**: Wajib (`session.user.id`)
- **Query Parameters**:
  - `page` (optional): Halaman data (default: 1)
  - `limit` (optional): Jumlah data per halaman (default: 10)
  - `status` (optional): Filter `BookingStatus` (`WAITING`, `CONFIRMED`, `PENDING`, `PAID`, `REFUNDED`, dll.)
  - `search` (optional): Filter pencarian nama pemesan, kode booking, atau nomor telepon
- **Efek Samping Otomatis (Background Side-effects)**:
  - Menghapus booking `WAITING` yang telah melewati `expiredAt` (24 jam).
  - Mengubah `CONFIRMED`/`PENDING` yang melewati `expiredAt` menjadi `EXPIRED` dan mengembalikan kursi.
  - Mengubah status `BOARDING` menjadi `COMPLETED` jika `schedule.departureTime <= now()`.
- **Response Sukses (200 OK)**:
  ```json
  {
    "data": [
      {
        "id": "uuid-booking",
        "bookingCode": "BB-482910",
        "name": "Ahmad Rizky",
        "phoneNumber": "081234567890",
        "totalPeople": 2,
        "totalPrice": 500000,
        "status": "PAID",
        "paidAt": "2026-10-25T13:10:00.000Z",
        "schedule": {
          "id": "uuid-schedule",
          "departureTime": "2026-10-25T15:00:00.000Z",
          "arrivalTime": "2026-10-25T23:00:00.000Z",
          "price": 250000,
          "departureCity": { "name": "Makassar" },
          "arrivalCity": { "name": "Toraja" },
          "bus": { "name": "Boeing Royal Executive" }
        }
      }
    ],
    "total": 1
  }
  ```

---

## 2. Pembaruan Status Booking Manual (`PUT /api/bookings/[id]`)
Mengubah status pesanan secara manual oleh operator (misalnya konfirmasi pembayaran tunai atau pembatalan tiket).

- **Method**: `PUT`
- **URL**: `/api/bookings/:id`
- **Autentikasi**: Wajib role `ADM` atau `OPT` (data shared)
- **Request Body**:
  ```json
  {
    "status": "PAID",
    "paymentMethod": "QRIS",
    "paymentRef": "REF-123456",
    "notes": "Pembayaran QRIS statis dikonfirmasi operator"
  }
  ```
  Untuk `CANCELLED`:
  ```json
  {
    "status": "CANCELLED",
    "reasonCode": "CUSTOMER_CANCELLED",
    "reasonNote": "Pemesan membatalkan perjalanan"
  }
  ```
- **Transisi yang didukung**:

| Dari | Ke |
| :--- | :--- |
| `WAITING` | `CONFIRMED`, `CANCELLED` |
| `CONFIRMED` | `PENDING`, `CANCELLED` |
| `PENDING` | `PAID`, `CANCELLED`, `EXPIRED` |
| `PAID` | refund melalui endpoint refund |
| `CHECKED_IN` | refund melalui endpoint refund |
| `REFUNDED` | tidak ada transisi |

- **Logika Bisnis & Perubahan Stok Kursi**:
  - `WAITING → CONFIRMED`: kursi dikunci melalui `ScheduleSeat`, `confirmedAt` diisi, lalu sistem otomatis mencatat `PENDING` dengan batas bayar 1 jam.
  - `PENDING → PAID`: tiket diterbitkan; kursi tidak dikurangi lagi.
  - `→ CANCELLED`: hanya sebelum lunas; wajib `reasonCode`; kursi dikembalikan dari assignment `ScheduleSeat`; tiket aktif dibatalkan.
  - Booking `PAID` tidak dapat dibatalkan; gunakan refund.
  - `→ EXPIRED`: alasan sistem `PAYMENT_TIMEOUT`; kursi dikembalikan.
  - Semua transisi memakai conditional update agar aman dari request bersamaan.
- **Response Sukses (200 OK)**:
  ```json
  {
    "message": "Booking updated",
    "data": {
      "status": "PAID",
      "paidAt": "2026-10-25T13:10:00.000Z",
      "expiredAt": null
    }
  }
  ```
- **Response Error (400 / 403 / 404)**:
  - `400`: Kursi tidak mencukupi untuk jumlah pemesan tersebut.
  - `404 Not Found`: Booking tidak ditemukan.

---

## 3. Penghapusan Data Booking (`DELETE /api/bookings/[id]`)
Menghapus booking **hanya jika statusnya `WAITING`**.

- **Method**: `DELETE`
- **URL**: `/api/bookings/:id`
- **Autentikasi**: Wajib role `ADM` atau `OPT` (data shared)
- **Response Sukses (200 OK)**:
  ```json
  {
    "message": "Booking WAITING berhasil dihapus."
  }
  ```
- **Response Error (400)**:
  - `"Hanya booking berstatus WAITING yang boleh dihapus. Gunakan pembatalan atau refund untuk status lain."`

---

## 3a. Refund Midtrans & Manual

### Mulai / Retry (`POST /api/bookings/[id]/refund`)

Refund selalu dilakukan untuk seluruh tiket pada booking. Tidak ada partial
refund. Jika seluruh tiket selesai direfund, booking menjadi `REFUNDED`.

```json
{
  "reasonCode": "CUSTOMER_REQUEST",
  "reasonNote": "Pemesan membatalkan perjalanan"
}
```
- Berlaku untuk `PAID`/`CHECKED_IN`.
- Refund selalu seluruh tiket dan langsung menjadi `REFUNDED`.
- Tidak ada proses Midtrans/manual, retry, atau sinkronisasi refund.

### Alur Refund
1. Operator mengisi alasan refund.
2. Sistem langsung memproses seluruh tiket sebagai `REFUNDED`.
3. Kursi dikembalikan dan tiket dibatalkan.
4. Tidak ada partial refund, stepper, retry, atau sinkronisasi.

### Manual — Tandai Selesai (`POST /api/bookings/[id]/refund/complete`)
```json
{
  "notes": "Transfer refund sudah dikirim ke rekening pemesan"
}
```
- `REFUND_PROCESSING`/`REFUND_FAILED` → `REFUNDED`.
- Kursi dikembalikan dan tiket aktif dibatalkan.

### Manual — Tandai Gagal (`POST /api/bookings/[id]/refund/fail`)
```json
{
  "notes": "Rekening pemesan tidak valid"
}
```
- `REFUND_PROCESSING`/`REFUND_FAILED` → `REFUND_FAILED`.
- Kursi tetap terkunci.

Detail: [refund.md](../payment-midtrans/refund.md).

---

## 3b. Detail Booking (`GET /api/bookings/[id]`)
Mengembalikan booking lengkap dengan schedule, bus, tickets, TicketHistory, dan BookingHistory.

## 3c. PDF Tiket (`GET /api/bookings/[id]/pdf`)
- `?download=1` untuk unduh.
- Satu file PDF berisi seluruh tiket pada booking.
- Query `ticketId` menghasilkan PDF khusus satu tiket.
- Query `download=1` memaksa unduhan; tanpa itu PDF ditampilkan inline untuk preview iframe.
- Akses ADM/OPT.
- Detail: [ticket-pdf.md](../features/tiket-pdf.md).

---

## 4. Export Laporan Booking (`GET /api/bookings/export`)
Menghasilkan CSV booking `PAID` berdasarkan tanggal keberangkatan. Filter tanggal opsional, mendukung preview per bis/rute/jadwal. Detail lengkap: [export-endpoints.md](./export-endpoints.md).

---

## 5. Ringkasan Endpoint Master Data Terkait
Selain pengelolaan booking, operator/admin memiliki endpoint CRUD untuk data master pendukung:
- `/api/buses`: Manajemen data armada bus dan keterkaitan fasilitas.
- `/api/schedules`: Pembuatan dan pembaruan jadwal rute serta penetapan harga.
- `/api/schedule-discounts`: `GET`/`PUT` template diskon persentase Senin–Minggu.
- `/api/facilities`: Pengelolaan kamus fasilitas armada.
- `/api/cities`: Manajemen data rute terminal kota.
- `/api/users/[id]`: `PATCH` nomor WhatsApp operator (Admin atau pemilik akun).

### Template Diskon (`GET/PUT /api/schedule-discounts`)
- Role: `ADM`, `OPT`.
- `GET` mengembalikan tujuh hari (`dayOfWeek` 1=Senin sampai 7=Minggu).
- `PUT` menerima seluruh tujuh nilai:
```json
{
  "discounts": [
    { "dayOfWeek": 1, "percent": 10 },
    { "dayOfWeek": 2, "percent": 0 },
    { "dayOfWeek": 3, "percent": 0 },
    { "dayOfWeek": 4, "percent": 0 },
    { "dayOfWeek": 5, "percent": 5 },
    { "dayOfWeek": 6, "percent": 15 },
    { "dayOfWeek": 7, "percent": 20 }
  ]
}
```
- Persentase valid `0–99`.
- `POST/PUT /api/schedules` menerima `basePrice`; server menyimpan `basePrice`, `discountPercent`, dan `price` final.
