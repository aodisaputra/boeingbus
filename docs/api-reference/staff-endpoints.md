# Referensi API Staff Terminal

Semua endpoint di halaman ini hanya untuk role `STAFF`.

Staff hanya dapat memproses booking pada schedule yang ditugaskan melalui
`ScheduleStaff`.

---

## `POST /api/bookings/verification`

Mencari booking/tiket, melakukan boarding per penumpang, atau mengubah status
perjalanan.

### Cari Booking

```json
{
  "bookingCode": "BB-482910",
  "action": "SEARCH"
}
```

Response berisi booking, passenger, ticket, schedule, armada, operator, dan
riwayat.

### Boarding Penumpang Terpilih

```json
{
  "bookingCode": "BB-482910",
  "action": "BOARD",
  "ticketIds": ["ticket-uuid-1", "ticket-uuid-2"]
}
```

### Boarding Semua yang Eligible

```json
{
  "bookingCode": "BB-482910",
  "action": "BOARD",
  "markAll": true
}
```

Boarding:

- Hanya ticket `paymentStatus = PAID`.
- Tidak bisa untuk ticket `REFUNDED` atau sudah `BOARDED`.
- Otomatis menandai `CHECKED_IN` jika belum.
- Mencatat `ActivityLog`; `TicketHistory` hanya dipakai untuk refund.

### Ubah Status Perjalanan

```json
{
  "bookingCode": "BB-482910",
  "action": "TRIP_STATUS",
  "tripStatus": "DELAYED",
  "notes": "Menunggu bus datang"
}
```

Status yang diterima: `SCHEDULED`, `DEPARTED`, `DELAYED`, `NOT_DEPARTED`,
`RESCHEDULED`, `ARRIVED`.

Perubahan memengaruhi ticket `PAID` yang sudah `CHECKED_IN` atau `BOARDED`.

---

## Kode Akses

- `401` jika bukan `STAFF`.
- `403` jika staff tidak ditugaskan pada schedule booking.
- `404` jika booking/tiket tidak ditemukan.
- `409` jika ticket sudah diproses request lain.


---

## Staff Schedule Dashboard

- `GET /api/staff/jadwal` — daftar jadwal yang ditugaskan ke staff.
- `GET /api/staff/jadwal/[id]` — detail jadwal, booking, penumpang, staff, history.
- `PUT /api/staff/jadwal/[id]/trip-status` — ubah status perjalanan.
- `GET /api/staff/bookings/[id]` — detail booking + tiket + history.
- `POST /api/staff/bookings/[id]/board` — boarding per tiket atau semua.
- `GET /api/staff/search?code=...` — cari booking/tiket lalu redirect.

Semua endpoint hanya untuk role `STAFF` dan memvalidasi `ScheduleStaff`.
Halaman staff:

- `/dasbor/verifikasi-tiket`
- `/dasbor/verifikasi-tiket/jadwal/[id]`
- `/dasbor/verifikasi-tiket/jadwal/[id]/bookings/[bookingId]`

Tidak menggunakan modal. Setiap aksi dicatat di `ActivityLog`.
