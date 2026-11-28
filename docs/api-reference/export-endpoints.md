# Referensi API Export Laporan Booking

Endpoint export menghasilkan file **CSV** berisi data booking berdasarkan **tanggal keberangkatan**. Satu baris mewakili satu booking.

---

## 1. Export / Preview (`GET /api/bookings/export`)

- **Method**: `GET`
- **URL**: `/api/bookings/export`
- **Autentikasi**: Wajib.
- **Role**: `ADM` atau `OPT` (data shared seluruh booking PAID).
- **Format**: CSV; atau JSON jika `preview=1`.

### Query Parameters

| Parameter | Wajib | Keterangan |
| :--- | :--- | :--- |
| `startDate` | Tidak | Tanggal awal `YYYY-MM-DD`. Jika diisi, data diambil dari tanggal tersebut ke depan. |
| `endDate` | Tidak | Tanggal akhir `YYYY-MM-DD`. Jika diisi, data diambil sampai tanggal tersebut. |
| `statuses` | Tidak | Daftar status booking dipisahkan koma. Default `PAID`. |
| `preview` | Tidak | `1` untuk mengembalikan JSON preview, bukan file CSV. |

### Aturan Filter

- Filter memakai **tanggal keberangkatan** (`schedule.departureTime`), bukan `paidAt`.
- Filter **date-only**, tanpa jam.
- Zona waktu: **Asia/Makassar (WITA)**.
- Status default: **`PAID`**. Status lain dapat dipilih melalui parameter `statuses`.
- Kedua tanggal kosong → semua tanggal keberangkatan.
- Hanya `startDate` → dari tanggal tersebut ke depan.
- Hanya `endDate` → sampai tanggal tersebut.
- Keduanya → rentang inklusif.
- `startDate > endDate` → HTTP `400`.
- Pada UI, rentang tanggal dan status dapat diubah sebelum mengunduh laporan.

### Contoh

```http
GET /api/bookings/export?startDate=2026-10-28&endDate=2026-10-31&preview=1
```

### Response Preview (200 OK)

```json
{
  "filters": {
    "startDate": "2026-10-28",
    "endDate": "2026-10-31"
  },
  "summary": {
    "totalBookings": 12,
    "totalPassengers": 21,
    "totalRevenue": 5250000
  },
  "groups": [
    {
      "busId": "uuid-bus",
      "bus": "Boeing Express",
      "routes": [
        {
          "route": "Makassar -> Toraja",
          "departureCity": "Makassar",
          "arrivalCity": "Toraja",
          "schedules": [
            {
              "scheduleId": "uuid-schedule",
              "departureTime": "2026-10-28T01:00:00.000Z",
              "arrivalTime": "2026-10-28T09:00:00.000Z",
              "departureDate": "2026-10-28",
              "departureTimeLabel": "09:00",
              "price": 250000,
              "bookings": [
                {
                  "id": "uuid-booking",
                  "bookingCode": "BB-482910",
                  "name": "Ahmad Rizky",
                  "phoneNumber": "081234567890",
                  "totalPeople": 2,
                  "totalPrice": 500000,
                  "status": "PAID",
                  "paidAt": "2026-10-27T10:00:00.000Z",
                  "paymentMethod": "QRIS",
                  "paymentRef": "trx-123",
                  "notes": null
                }
              ]
            }
          ]
        }
      ]
    }
  ]
}
```

### Response File CSV (200 OK)

Header:

```text
Content-Type: text/csv; charset=utf-8
Content-Disposition: attachment; filename="boeingbus-laporan-booking-2026-10-28-2026-10-31.csv"
```

Format:
- UTF-8 BOM.
- Delimiter `;`.
- Semua nilai di-escape dengan tanda kutip.
- Satu baris = satu booking, bukan per tiket atau per penumpang.
- Tanggal pembatalan/refund kosong ditulis `-`.
- Alasan pembatalan memakai catatan alasan, label kode alasan, lalu `cancelReason`.
- Alasan refund memakai catatan alasan, label kode alasan, lalu `refundReason`.
- Tanggal refund memakai `Booking.refundedAt`.
- Data diurutkan: **bus → rute → jadwal → pemesan**.

Kolom CSV:

1. No
2. Kode Pemesanan
3. Rute Perjalanan
4. Unit Bis
5. Harga Tiket
6. Status Pemesanan (raw enum: `WAITING`, `CONFIRMED`, `PENDING`, `PAID`, `CANCELLED`, `REFUNDED`)
7. Total Penumpang
8. Total Pembayaran
9. Tanggal Pembayaran
10. Metode Pembayaran
11. Tanggal Pembatalan
12. Alasan Pembatalan
13. Kode Alasan Pembatalan
14. Tanggal Refund
15. Alasan Refund
16. Kode Alasan Refund

---

## 2. Akses Data

| Role | Cakupan |
| :--- | :--- |
| `ADM` | Seluruh booking sesuai filter. |
| `OPT` | Seluruh booking sesuai filter (shared multi-operator). |
| `STAFF` | Ditolak `403`. |
| Tanpa sesi | Ditolak `401`. |

---

## 3. Error Umum

| Status | Penyebab |
| :--- | :--- |
| `400` | Format tanggal salah atau `startDate > endDate`. |
| `401` | Belum login. |
| `403` | Role bukan Admin/Operator. |
| `500` | Gagal membangun file export. |
