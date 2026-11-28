# Skema Basis Data & Relasi Entitas (Prisma ORM)

Dokumen ini mendokumentasikan skema database relational yang digunakan pada **BoeingBus**, struktur tabel, kamus data, relasi antar entitas, serta indeks performa.

---

## Kursi v4

- `BusSeat`: master kursi bus (`name`, `row`, `column`, `kind`).
- `ScheduleSeat`: snapshot kursi per jadwal + status `AVAILABLE/LOCKED/BOOKED`,
  `lockToken`, `lockExpiresAt`, `bookingId`. Kolom write-only
  `originBusSeatId` sudah dihapus.
- `ScheduleSeatHistory`: audit snapshot dan perubahan status kursi.
- `Ticket.scheduleSeatId` dan `Ticket.seatName`: kursi yang dipilih.
- `Schedule.seat_available` dihitung dari kursi snapshot yang masih `AVAILABLE`.
- Perubahan `BusSeat` tidak mengubah `ScheduleSeat` yang sudah ada.

## Model Passenger & Ticket v3

### ERD Tambahan

```mermaid
erDiagram
    Booking ||--o{ Passenger : "memiliki"
    Passenger ||--|| Ticket : "memiliki satu tiket"
    Booking ||--o{ Ticket : "memiliki"
    Schedule ||--o{ ScheduleStaff : "ditugaskan"
    User ||--o{ ScheduleStaff : "bertugas"
    Schedule ||--o{ ScheduleHistory : "riwayat"
    Ticket ||--o{ TicketHistory : "riwayat"
```

### Passenger

| Field | Keterangan |
| :--- | :--- |
| `bookingId` | Relasi ke Booking. |
| `passengerIndex` | Urutan penumpang, unik per booking. |
| `name` | Nama penumpang. |
| `phoneNumber` | Nomor HP, wajib untuk passenger pertama. |

### Ticket

| Field | Keterangan |
| :--- | :--- |
| `passengerId` | Relasi 1:1 ke Passenger. |
| `price` | Harga tiket. |
| `paymentStatus` | `UNPAID`, `PAID`, `REFUNDED`. |
| `status` | `ISSUED`, `USED`, `EXPIRED`. |
| `expiredAt` | Waktu tiket otomatis kedaluwarsa. |
| `seatName`, `scheduleSeatId` | Relasi kursi tiket. |

Refund tiket tidak lagi menyimpan timestamp/key/failure sendiri; status refund
disimpan pada Booking. Field legacy `passengerName`, `passengerIndex`, `usedAt`
dipertahankan untuk kompatibilitas.

### ScheduleStaff

Composite primary key `(scheduleId, staffId)`, relasi many-to-many antara
Schedule dan User role `STAFF`.

### ScheduleHistory

Menyimpan `availabilityStatus`, `action` (`HistoryAction`),
`actorId`, `actorType`, dan `notes`.

- `actorId` berelasi ke `User` dengan `onDelete: SetNull`.
- `actorType`: `USER`, `SYSTEM`, `PASSENGER`, atau `GATEWAY`.
- Actor lama berupa string dimigrasikan dengan mencocokkan nama/email/id user.
- Riwayat tanpa actor yang cocok ditampilkan sesuai `actorType`.
- Semua riwayat memakai timeline dot dan garis penghubung.

### Standar Audit

- `ActorType`: `USER`, `SYSTEM`, `PASSENGER`, `GATEWAY`.
- `HistoryAction`: enum standar untuk `ScheduleHistory`, `BookingHistory`,
  `TicketHistory`, dan `ScheduleSeatHistory`.
- Aksi lama seperti `RESCHEDULE`, `AVAILABILITY_STATUS`, `TRIP_STATUS`, dan
  `SEAT_PREFERENCE` dimigrasikan ke kode standar.
- Semua halaman riwayat memakai timeline dengan dot dan garis penghubung.

### ActivityLog

Audit trail untuk ADM & OPT:

- `userId` relasi ke `User` (`onDelete: SetNull`)
- `actorType`: `USER`, `SYSTEM`, `PASSENGER`, atau `GATEWAY`
- `action`
- `description`
- `createdAt`, `updatedAt`

Nilai enum yang tidak digunakan (`EXPORT`, `ASSIGNMENT`, `OTHER`) sudah dihapus.

### BookingStatus v3

Status pembayaran: `WAITING`, `CONFIRMED`, `PENDING`, `PAID`,
`REFUNDED`, `CANCELLED`, `EXPIRED`.

Status refund hanya satu: `REFUNDED`.

---

## 📊 Diagram Relasi Entitas (ERD)

```mermaid
erDiagram
    Role ||--o{ User : "memiliki"
    Bus ||--o{ BusFacility : "memiliki relasi"
    Facility ||--o{ BusFacility : "berada dalam"
    Bus ||--o{ Schedule : "ditugaskan pada"
    City ||--o{ Schedule : "departureCity"
    City ||--o{ Schedule : "arrivalCity"
    Schedule ||--o{ Booking : "memiliki banyak pesanan"
    Booking ||--o{ BookingHistory : "memiliki riwayat status"
    Booking ||--o{ Ticket : "memiliki banyak tiket fisik/digital"
    Ticket ||--o{ TicketHistory : "memiliki riwayat status"

    Role {
        string id PK "UUID"
        string name UK
        RoleCode code UK "ADM | OPT | STAFF"
        datetime createdAt
        datetime updatedAt
    }

    User {
        string id PK "UUID"
        string name UK "Username login"
        string fullName "Nullable - Nama tampilan"
        string email UK
        string password "Bcrypt hash"
        string phoneNumber "Nullable - WhatsApp operator"
        string totpSecret "Nullable"
        boolean totpEnabled
        string roleId FK
        datetime createdAt
        datetime updatedAt
    }

    Bus {
        string id PK "UUID"
        string name UK
        int seat_capacity
        datetime createdAt
        datetime updatedAt
    }

    Facility {
        string id PK "UUID"
        string name UK
        datetime createdAt
        datetime updatedAt
    }

    BusFacility {
        string busId PK, FK
        string facilityId PK, FK
        datetime createdAt
        datetime updatedAt
    }

    City {
        string id PK "UUID"
        string name UK
        datetime createdAt
        datetime updatedAt
    }

    Schedule {
        string id PK "UUID"
        string busId FK
        string departureCityId FK
        string arrivalCityId FK
        datetime departureTime
        datetime arrivalTime
        int price
        int seat_available
        boolean isActive "Default: false"
        datetime createdAt
        datetime updatedAt
    }

    Booking {
        string id PK "UUID"
        string bookingCode UK "Format BB-XXXXXX"
        string name
        string phoneNumber
        int totalPeople
        int totalPrice
        BookingStatus status "WAITING|CONFIRMED|PENDING|PAID|..."
        datetime confirmedAt "Nullable"
        datetime paidAt "Nullable"
        datetime cancelledAt "Nullable"
        datetime expiredAt "Nullable"
        string paymentProvider "Nullable (MIDTRANS|MANUAL)"
        string paymentMethod "Nullable"
        string paymentRef "Nullable"
        string notes "Nullable"
        string statusNote "Nullable"
        string cancelReason "Nullable"
        string cancelReasonCode "Nullable"
        string cancelReasonNote "Nullable"
        string refundReason "Nullable"
        string refundReasonCode "Nullable"
        string refundReasonNote "Nullable"
        datetime refundedAt "Nullable"
        string scheduleId FK
        datetime createdAt
        datetime updatedAt
    }

    BookingHistory {
        string id PK "UUID"
        string bookingId FK
        BookingStatus status "WAITING|CONFIRMED|PENDING|PAID|..."
        HistoryAction action
        string actorId FK "Nullable"
        ActorType actorType "USER | SYSTEM | PASSENGER | GATEWAY"
        string notes "Nullable"
        string reasonCode "Nullable"
        string reasonNote "Nullable"
        datetime createdAt
    }

    Ticket {
        string id PK "UUID"
        string ticketCode UK "Format TKT-XXXX-XXXX"
        string bookingCode "Format BB-XXXXXX"
        int passengerIndex "Nomor urut penumpang"
        string passengerName "Nullable"
        string qrCode "Data URL / Payload QR Code"
        TicketStatus status "ACTIVE | USED | CANCELLED"
        datetime usedAt "Nullable"
        string bookingId FK
        datetime createdAt
        datetime updatedAt
    }

    TicketHistory {
        string id PK "UUID"
        string ticketId FK
        string actorId FK "Nullable"
        ActorType actorType "USER | SYSTEM | PASSENGER | GATEWAY"
        string notes "Nullable"
        datetime createdAt
    }
```

---

## 🗃️ Kamus Data (Data Dictionary)

### 1. Enum: `RoleCode`
Mendefinisikan kode peran resmi pengguna di dalam sistem:
- `ADM`: Administrator (akses penuh konfigurasi sistem).
- `OPT`: Operator Bus (pemilik armada dan pengatur jadwal rute).
- `STAFF`: Petugas Terminal (melakukan verifikasi boarding tiket).

### 2. Enum: `BookingStatus`
Siklus status tiket penumpang:
- `WAITING`: Booking manual dibuat, menunggu konfirmasi operator.
- `CONFIRMED`: Operator mengonfirmasi; kursi dikunci. Bersifat transien.
- `PENDING`: Menunggu pembayaran setelah konfirmasi.
- `PAID`: Pembayaran berhasil diverifikasi.
- `CHECKED_IN`: Penumpang telah melakukan check-in mandiri.
- `BOARDING`: Tiket telah diverifikasi oleh petugas terminal.
- `COMPLETED`: Perjalanan telah selesai.
- `CANCELLED`: Pesanan dibatalkan; kursi dikembalikan jika terkunci.
- `EXPIRED`: Pembayaran melewati batas waktu; kursi dikembalikan.
- `REFUNDED`: Dana sudah dikembalikan; kursi dikembalikan.

### 3. Enum: `TicketStatus`
Status tiket penumpang individual:
- `ACTIVE`: Tiket valid, siap digunakan untuk check-in.
- `USED`: Tiket telah berhasil digunakan untuk check-in (tidak dapat digunakan kembali).
- `CANCELLED`: Tiket dibatalkan karena pembatalan pemesanan.

### 4. Model: `Ticket` (Tiket Penumpang)
| Kolom | Tipe | Penjelasan |
| :--- | :--- | :--- |
| `id` | String (UUID) | Kunci utama tiket |
| `ticketCode` | String (Unique) | Kode unik tiket individual (contoh: `TKT-7DGP-HDZB`) |
| `bookingCode` | String | Kode booking induk |
| `passengerIndex` | Int | Nomor urut kursi/penumpang (1..totalPeople) |
| `passengerName` | String? | Nama penumpang |
| `qrCode` | String (Text) | Data URL gambar QR Code / encoded payload identitas |
| `status` | TicketStatus | `ACTIVE`, `USED`, atau `CANCELLED` |
| `usedAt` | DateTime? | Waktu saat tiket berhasil di-check-in |
| `bookingId` | String (FK) | Relasi ke `Booking` induk |

### 5. Model: `TicketHistory` (Riwayat Refund Tiket)
| Kolom | Tipe | Penjelasan |
| :--- | :--- | :--- |
| `id` | String (UUID) | Kunci utama log refund |
| `ticketId` | String (FK) | Relasi ke tiket terkait |
| `actorId` | String? (FK) | Relasi ke `User` jika aksi dilakukan pengguna |
| `actorType` | ActorType | `USER`, `SYSTEM`, `PASSENGER`, atau `GATEWAY` |
| `notes` | String? | Catatan refund |
| `createdAt` | DateTime | Waktu refund dicatat |
### 6. Model: `BookingHistory` (Riwayat Perubahan Status Pemesanan)
| Kolom | Tipe | Penjelasan |
| :--- | :--- | :--- |
| `id` | String (UUID) | Kunci utama log riwayat |
| `bookingId` | String (FK) | Relasi ke pemesanan terkait (`Booking`) |
| `status` | BookingStatus | Status booking saat log dicatat |
| `action` | HistoryAction | Aksi pemicu terstandar. |
| `actorId` | String? (FK) | Relasi ke `User` jika aksi dilakukan pengguna. |
| `actorType` | ActorType | `USER`, `SYSTEM`, `PASSENGER`, atau `GATEWAY`. |
| `notes` | String? | Catatan penjelasan aksi |
| `reasonCode` | String? | Kode kategori alasan transisi. |
| `reasonNote` | String? | Catatan alasan transisi. |
| `createdAt` | DateTime | Waktu pencatatan log riwayat (tanggal dan waktu) |

### 6a. Model: `User` — Field Tambahan
| Kolom | Tipe | Penjelasan |
| :--- | :--- | :--- |
| `fullName` | String? | Nama tampilan; tidak mengubah username login. |
| `phoneNumber` | String? | Nomor WhatsApp operator; ditampilkan ke pemesan dan landing page. |
| `totpSecret` | String? | Secret TOTP 2FA (plaintext, lihat catatan produksi). |
| `totpEnabled` | Boolean | Status aktif autentikasi dua faktor. |

### 7. Model: `Schedule` (Jadwal Perjalanan)
| Kolom | Tipe | Penjelasan |
| :--- | :--- | :--- |
| `id` | String (UUID) | Kunci utama jadwal |
| `busId` | String (FK) | Merujuk ke armada bus yang ditugaskan |
| `departureCityId`| String (FK) | Kota terminal keberangkatan |
| `arrivalCityId` | String (FK) | Kota terminal tujuan kedatangan |
| `departureTime` | DateTime | Waktu keberangkatan bus |
| `arrivalTime` | DateTime | Estimasi waktu tiba |
| `price` | Int | Harga per kursi penumpang (IDR) |
| `seat_available`| Int | Jumlah sisa kursi yang belum dipesan |
| `isActive` | Boolean | Status aktifasi jadwal untuk pemesanan publik |

### 8. Model: `Booking` (Pemesanan Tiket)
| Kolom | Tipe | Penjelasan |
| :--- | :--- | :--- |
| `id` | String (UUID) | Kunci utama pemesanan |
| `bookingCode` | String (Unique)| Kode unik tiket pelanggan (contoh: `BB-184920`) |
| `name` | String | Nama pemesan sesuai identitas (KTP/SIM) |
| `phoneNumber` | String | Nomor WhatsApp/telepon aktif pemesan |
| `totalPeople` | Int | Jumlah kursi yang dipesan |
| `totalPrice` | Int | Total biaya (`totalPeople * schedule.price`) |
| `status` | BookingStatus | Status pemesanan saat ini |
| `paidAt` | DateTime? | Timestamp konfirmasi pembayaran |
| `expiredAt` | DateTime? | Waktu batas akhir pembayaran |
| `paymentProvider` | String? | `"MIDTRANS"` atau `"MANUAL"` |
| `paymentMethod`| String? | Metode pembayaran |
| `paymentRef` | String? | ID transaksi atau referensi pembayaran |
| `notes` | String? | Catatan tambahan / instruksi pembayaran |
| `statusNote` | String? | Catatan status umum (mis. menunggu pembayaran). |
| `cancelReason` | String? | Ringkasan alasan pembatalan. |
| `cancelReasonCode` | String? | Kode kategori pembatalan. |
| `cancelReasonNote` | String? | Catatan alasan pembatalan. |
| `refundReason` | String? | Ringkasan alasan refund. |
| `refundReasonCode` | String? | Kode kategori refund. |
| `refundReasonNote` | String? | Catatan alasan refund. |
| `refundedAt` | DateTime? | Waktu refund selesai. |

---

## ⚡ Indeks & Performa

Untuk menjaga kecepatan query pada skala data besar:
1. `Booking(scheduleId)`: Mempercepat filter data pemesan berdasarkan jadwal tertentu.
3. `Booking(bookingCode)`: Mempercepat lookup status tiket dan verifikasi staf terminal secara instan.
4. `User(email, name)` & `Role(code)`: Kunci unik untuk autentikasi cepat.
