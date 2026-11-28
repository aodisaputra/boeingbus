# Siklus Hidup Booking, Passenger & Ticket

Dokumen ini menjelaskan state machine **BoeingBus** setelah pemisahan data
Booking, Passenger, dan Ticket.

---

## 🔄 Booking Status (Pembayaran)

Booking hanya menyimpan status pembayaran. Status operasional dipindah ke Ticket.

```mermaid
stateDiagram-v2
    [*] --> WAITING: Booking manual dibuat
    WAITING --> CONFIRMED: Operator konfirmasi
    CONFIRMED --> PENDING: Menunggu pembayaran
    PENDING --> PAID: Pembayaran valid
    WAITING --> CANCELLED
    WAITING --> [*]: expiredAt terlewati / dihapus
    CONFIRMED --> CANCELLED
    PENDING --> CANCELLED
    PAID --> REFUNDED: Seluruh tiket direfund
    CANCELLED --> [*]
    REFUNDED --> [*]
```

| Status | Arti |
| :--- | :--- |
| `WAITING` | Menunggu konfirmasi operator. |
| `CONFIRMED` | Booking dikonfirmasi; kursi dikunci. |
| `PENDING` | Menunggu pembayaran. |
| `PAID` | Pembayaran lunas. |
| `REFUNDED` | Semua tiket sudah direfund. |
| `CANCELLED` | Booking dibatalkan. |


Booking **tidak lagi** memiliki status `CHECKED_IN`, `BOARDING`, atau `COMPLETED`.

---

## 🎫 Ticket Status

Setiap Passenger memiliki tepat satu Ticket. Ticket diterbitkan saat booking dibuat.

| Field | Nilai |
| :--- | :--- |
| `paymentStatus` | `UNPAID`, `PAID`, `REFUNDED` |
| `status` | `ISSUED`, `USED`, `EXPIRED` |

Ticket menyimpan `price`, `scheduleSeatId`, `seatName`, `usedAt`, dan
`expiredAt`. Data refund berada pada Booking.

---

## 👤 Passenger

- Booking memiliki satu atau banyak Passenger.
- Passenger menyimpan `name` dan `phoneNumber`.
- Passenger pertama menjadi kontak utama booking.
- Nomor tiket: `TKT-XXXX-XXXX`, acak dan terhubung ke booking melalui relasi database.

---

## 🪑 Kursi Berbasis Nomor

- Setiap schedule memiliki snapshot `ScheduleSeat` dari `BusSeat`.
- Penumpang memilih kursi sebelum mengisi data.
- Kursi dikunci sementara selama checkout (`LOCKED`) dengan token dan TTL 10 menit.
- Booking `WAITING` tidak menahan kursi; pilihan kursi disimpan sebagai `BookingSeatPreference`.
- Booking `CONFIRMED/PENDING` menahan kursi 30 menit.
- Pemesanan publik ditutup saat hari keberangkatan tiba (00.00 WITA). Pemesanan terakhir adalah H-1 pukul 23.59 WITA.
- Pembayaran `PAID` mengubah kursi menjadi `BOOKED`.
- Cancel/expire/refund melepas kursi kembali ke `AVAILABLE`.
- `ScheduleSeat` menjadi sumber kebenaran kursi; tidak ada flag
  `Booking.seatsReserved` atau `Ticket.seatReserved`.
- Refund/cancel/expire melepas assignment `ScheduleSeat` milik booking.
- `Schedule.seat_available` dihitung ulang dari kursi `AVAILABLE`.
- `Ticket.seatName` menyimpan snapshot nama kursi untuk tiket/PDF.

---

## ✅ Check-In Mandiri

- Memakai nomor tiket.
- Hanya untuk `paymentStatus = PAID`.
- Dibuka **H-2 sampai departureTime**.
- Schedule harus `OPEN`.
- Trip status tidak boleh `DEPARTED`, `NOT_DEPARTED`, atau `ARRIVED`.
- Atomic update mencegah check-in ganda.
- Booking status tetap `PAID`.

---

## 🚌 Boarding oleh Staff

- Hanya role `STAFF`.
- Staff hanya dapat mengakses schedule yang ditugaskan via `ScheduleStaff`.
- Pencarian utama memakai kode booking; scan kode tiket tetap didukung.
- Staff menandai penumpang yang benar-benar hadir.
- Boarding otomatis menandai check-in bila belum dilakukan.
- Setiap aksi dicatat di `TicketHistory` dan `ActivityLog`.

---

## 🔁 Refund Per Ticket

- Refund dilakukan per ticket, full amount ticket.
- Refund selalu untuk seluruh tiket → Booking `REFUNDED`.
- Semua ticket refund → Booking `REFUNDED`.
- Midtrans: refund amount = `Ticket.price`, key = `REF-{ticketCode}`.
- Manual: operator menandai selesai/gagal per ticket.
- Kursi dilepas saat refund selesai.
- Status booking dihitung ulang dari status pembayaran ticket.

---

## 🕒 Perjalanan

- Staff mengubah `Schedule.tripStatus`.
- Perubahan memengaruhi ticket `PAID` yang sudah `CHECKED_IN` atau `BOARDED`.
- `RESCHEDULED` ditetapkan staff; operator mengubah tanggal/jam.
- Perubahan jadwal dicatat di `ScheduleHistory`.
