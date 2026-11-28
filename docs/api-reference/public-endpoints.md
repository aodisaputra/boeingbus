# Referensi API Publik (Customer Endpoints)

Dokumen ini mendokumentasikan seluruh API endpoint yang dapat diakses oleh publik (tanpa autentikasi) untuk kebutuhan pencarian jadwal, pemesanan tiket, pengecekan status, dan self check-in.

---

## 0. Daftar Operator (`GET /api/operators`)
Mengambil daftar operator aktif yang memiliki nomor WhatsApp untuk ditampilkan di landing page.

- **Method**: `GET`
- **URL**: `/api/operators`
- **Autentikasi**: Tidak diperlukan
- **Response**:
  ```json
  {
    "data": [
      {
        "id": "uuid-operator",
        "name": "Boeing Bus",
        "phoneNumber": "08115932300"
      }
    ]
  }
  ```

---

## 1. Daftar Kota (`GET /api/cities`)
Mengambil daftar seluruh kota terminal yang tersedia di sistem untuk pengisian dropdown asal dan tujuan.

- **Method**: `GET`
- **URL**: `/api/cities`
- **Autentikasi**: Tidak diperlukan
- **Catatan internal**: `staff` dan `histories` hanya disertakan jika request
  memakai session `ADM`/`OPT`. Response publik tidak memuat data internal
  tersebut.
- **Response Sukses (200 OK)**:
  ```json
  {
    "data": [
      { "id": "uuid-1", "name": "Makassar" },
      { "id": "uuid-2", "name": "Toraja" },
      { "id": "uuid-3", "name": "Palopo" }
    ],
    "total": 3
  }
  ```

---

## 2. Pencarian Jadwal Bus (`GET /api/schedules`)
Mencari jadwal bus aktif berdasarkan kriteria rute, tanggal, nama armada, dan paginasi.

- **Method**: `GET`
- **URL**: `/api/schedules`
- **Query Parameters**:
  - `page` (optional): Halaman data (default: 1)
  - `limit` (optional): Jumlah data per halaman (default: 10)
  - `departureCity` (optional): ID kota keberangkatan
  - `arrivalCity` (optional): ID kota tujuan
  - `departureTime` (optional): Rentang awal tanggal keberangkatan (ISO String)
  - `backTime` (optional): Rentang akhir tanggal keberangkatan (ISO String)
  - `search` (optional): Pencarian nama armada bus
- **Response Sukses (200 OK)**:
  ```json
  {
    "data": [
      {
        "id": "uuid-schedule",
        "departureTime": "2026-10-25T13:00:00.000Z",
        "arrivalTime": "2026-10-25T21:00:00.000Z",
        "price": 250000,
        "seat_available": 24,
        "isActive": true,
        "departureCity": { "name": "Makassar" },
        "arrivalCity": { "name": "Toraja" },
        "bus": {
          "name": "Boeing Royal Executive",
          "owner": { "name": "Boeing Bus Perkasa" },
          "facilities": [
            { "facility": { "id": "fac-1", "name": "AC" } },
            { "facility": { "id": "fac-2", "name": "WiFi" } }
          ]
        }
      }
    ],
    "total": 1
  }
  ```

---

## 3. Detail Jadwal Tertentu (`GET /api/schedules/[id]`)
Mengambil rincian lengkap satu jadwal perjalanan untuk halaman formulir pemesanan.

- **Method**: `GET`
- **URL**: `/api/schedules/:id`
- **Autentikasi**: Tidak diperlukan
- **Response Sukses (200 OK)**:
  ```json
  {
    "data": {
      "id": "uuid-schedule",
      "departureTime": "2026-10-25T13:00:00.000Z",
      "arrivalTime": "2026-10-25T21:00:00.000Z",
      "price": 250000,
      "seat_available": 24,
      "isActive": true,
      "departureCity": { "name": "Makassar" },
      "arrivalCity": { "name": "Toraja" },
      "bus": {
        "name": "Boeing Royal Executive",
        "owner": { "name": "Boeing Bus Perkasa" },
        "facilities": [ ... ]
      }
    }
  }
  ```

---

## 4. Pembuatan Reservasi Tiket (`POST /api/bookings`)
Membuat pesanan tiket baru oleh calon penumpang publik.

- **Method**: `POST`
- **URL**: `/api/bookings`
- **Request Body**:
  ```json
  {
    "scheduleId": "uuid-schedule",
    "passengers": [
      { "name": "Ahmad Rizky", "phoneNumber": "081234567890" },
      { "name": "Siti Aminah", "phoneNumber": "081234567891" }
    ],
    "paymentMode": "midtrans",
    "turnstileToken": "token-captcha"
  }
  ```
  - `passengers` wajib; penumpang pertama menjadi kontak utama.
  - Setiap passenger mendapat satu Ticket saat booking dibuat.
  - Nomor WhatsApp menerima format `08...`, `628...`, atau `+628...` dan disimpan dalam format `+62`.
  - Pemesanan ditolak setelah hari keberangkatan tiba (00.00 WITA).
  - Checkout publik hanya mendukung QRIS Midtrans (`paymentMode: "midtrans"` atau kosong).
  - `paymentMode: "manual"` ditolak dengan HTTP `400`; booking manual hanya melalui dashboard operator.
  - Jika `NEXT_PUBLIC_ENABLE_MIDTRANS_QRIS=false`, endpoint mengembalikan HTTP `503`.
  - `name`, `phoneNumber`, dan `totalPeople` masih diterima untuk kompatibilitas lama.
- **Response Sukses (201 Created)**:
  ```json
  {
    "message": "Pesanan berhasil dibuat. Silakan lakukan pembayaran QRIS.",
    "data": {
      "id": "uuid-booking",
      "bookingCode": "BB-482910",
      "name": "Ahmad Rizky",
      "phoneNumber": "081234567890",
      "totalPeople": 2,
      "totalPrice": 500000,
      "status": "PENDING",
      "paymentProvider": "MIDTRANS",
      "paymentMethod": "QRIS",
      "expiredAt": "2026-10-25T14:00:00.000Z",
      "statusNote": "Menunggu pembayaran QRIS Midtrans."
    },
    "accessToken": "token-akses-booking",
    "payment": {
      "mode": "midtrans",
      "status": "PENDING",
      "amount": 500000,
      "qrisImageUrl": "data:image/png;base64,...",
      "expiresAt": "2026-10-25T14:00:00.000Z"
    },
    "qris": {
      "qrString": "000201...",
      "qrCodeUrl": "data:image/png;base64,...",
      "expiryTime": "2026-10-25T14:00:00.000Z",
      "grossAmount": 500000,
      "transactionId": "uuid-transaksi-midtrans"
    }
  }
  ```
- **Catatan status**:
  - Booking publik selalu dibuat melalui transisi **`CONFIRMED` → `PENDING`**.
  - Kursi langsung dikunci dan batas pembayaran mengikuti `expiredAt`.
  - `PENDING` yang melewati batas akan dihapus dan kursi dikembalikan.

---

## 5. Cek Status Tiket Pelanggan (`POST /api/bookings/status`)
Melihat status e-ticket dan informasi perjalanan menggunakan kode booking.

- **Method**: `POST`
- **URL**: `/api/bookings/status`
- **Request Body**:
  ```json
  {
    "bookingCode": "BB-482910",
    "turnstileToken": "token-captcha"
  }
  ```
  - Lookup awal wajib captcha.
  - Polling/refresh dapat mengirim `accessToken` hasil response sebelumnya tanpa captcha.
- **Response Sukses (200 / 201)**:
  ```json
  {
    "data": {
      "id": "uuid-booking",
      "bookingCode": "BB-482910",
      "name": "Ahmad Rizky",
      "status": "PAID",
      "totalPeople": 2,
      "totalPrice": 500000,
      "schedule": {
        "departureTime": "2026-10-25T13:00:00.000Z",
        "arrivalTime": "2026-10-25T21:00:00.000Z",
        "departureCity": { "name": "Makassar" },
        "arrivalCity": { "name": "Toraja" },
      "bus": { "name": "Boeing Royal Executive" }
    }
  },
  "accessToken": "token-akses-booking",
  "payment": null
}
```

Jika booking `WAITING`, `CONFIRMED`, atau `PENDING` dengan metode `QRIS_STATIC`, response juga berisi objek `payment` (nominal, gambar QRIS statis, kontak operator, alasan status, dan `expiresAt`). QRIS hanya ditampilkan setelah status `PENDING`.

---

## 6. Self Check-In Mandiri (`POST /api/bookings/check-in`)
Melakukan check-in mandiri oleh penumpang menggunakan kode booking (`BB-...`) atau kode tiket individual (`TKT-...`) sebelum berangkat.

- **Method**: `POST`
- **URL**: `/api/bookings/check-in`
- **Request Body**:
  ```json
  {
    "bookingCode": "BB-482910",
    "turnstileToken": "token-captcha"
  }
  ```
  *(Atau dapat mengirimkan `"bookingCode": "TKT-BB-482910-01"` untuk check-in per tiket. Jika sudah memiliki `accessToken`, kirim token tersebut sebagai ganti captcha.)*
- **Response Sukses (200 OK)**:
  ```json
  {
    "message": "Check-in berhasil untuk 2 tiket!"
  }
  ```
- **Response Error (400 / 404)**:
  - `"Data pemesanan tidak ditemukan."`: Kode booking tidak terdaftar.
  - `"Check-in gagal, pesanan belum dibayar."`: Tiket belum lunas dibayar.

---

## 7. Validasi Tiket & QR Code Backend (`POST /api/tickets/validate`)
Memvalidasi identitas unik tiket penumpang dan kode QR sebelum check-in atau boarding.

- **Method**: `POST`
- **URL**: `/api/tickets/validate`
- **Request Body**:
  ```json
  {
    "ticketCode": "TKT-BB-482910-01",
    "bookingCode": "BB-482910"
  }
  ```
  *(Atau mengirimkan `qrPayload` hasil scan kamera QR Code).*
- **Response Sukses (200 OK)**:
  ```json
  {
    "valid": true,
    "canCheckIn": true,
    "message": "Tiket valid dan siap digunakan untuk check-in.",
    "data": {
      "id": "uuid-ticket-1",
      "ticketCode": "TKT-BB-482910-01",
      "bookingCode": "BB-482910",
      "passengerIndex": 1,
      "passengerName": "Ahmad Rizky (Penumpang 1)",
      "status": "ACTIVE",
      "histories": [
        {
          "action": "CREATED",
          "status": "ACTIVE",
          "actorType": "SYSTEM",
          "actor": null,
          "createdAt": "2026-10-22T10:00:00.000Z"
        }
      ]
    }
  }
  ```

---

## 8. Check-In Tiket Individual Atomic (`POST /api/tickets/check-in`)
Melakukan check-in tiket individual dengan proteksi transaksi atomik (*concurrency-safe*). Tiket yang sudah berstatus `USED` atau `CANCELLED` tidak dapat digunakan kembali.

- **Method**: `POST`
- **URL**: `/api/tickets/check-in`
- **Request Body**:
  ```json
  {
    "ticketCode": "TKT-BB-482910-01",
    "bookingCode": "BB-482910",
    "notes": "Check-in mandiri oleh penumpang",
    "accessToken": "token-akses-booking"
  }
  ```
  *(Jika `accessToken` tidak tersedia, kirim `turnstileToken` captcha.)*
- **Response Sukses (200 OK)**:
  ```json
  {
    "message": "Check-in tiket TKT-BB-482910-01 berhasil!",
    "data": {
      "ticketCode": "TKT-BB-482910-01",
      "status": "USED",
      "usedAt": "2026-10-22T12:00:00.000Z",
      "histories": [ ... ]
    }
  }
  ```
- **Response Error (400 / 404 / 409)**:
  - 400: `"Tiket sudah pernah digunakan untuk check-in (USED) dan tidak dapat digunakan lagi."`
  - 400: `"Tiket telah dibatalkan (CANCELLED) dan tidak dapat digunakan kembali."`
  - 409: `"Tiket sudah digunakan oleh permintaan lain secara bersamaan (Concurrency Conflict)."`

---

## 9. Detail Tiket & Riwayat (`GET /api/tickets/:code`)
Mengambil rincian data tiket tunggal beserta riwayat refund (`TicketHistory`).

- **Method**: `GET`
- **URL**: `/api/tickets/:code`
- **Response Sukses (200 OK)**:
  ```json
  {
    "data": {
      "ticketCode": "TKT-BB-482910-01",
      "status": "USED",
      "qrCode": "data:image/png;base64,...",
      "histories": [ ... ]
    }
  }
  ```

