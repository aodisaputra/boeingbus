# Manajemen Jadwal, Staff & Ketersediaan

Dokumen ini menjelaskan aturan `Schedule` pada BoeingBus.

---

## Snapshot Kursi

- Saat jadwal dibuat, `BusSeat` disalin ke `ScheduleSeat`.
- Snapshot dicatat di `ScheduleSeatHistory` (`SNAPSHOT_CREATED`).
- Perubahan layout master bus tidak memengaruhi jadwal lama.
- Ganti bus hanya boleh jika jadwal belum memiliki booking; snapshot dibuat ulang.
- Layout default: 2x2 dengan aisle, baris belakang 5 kursi, kursi supir di depan
  dan tidak dihitung kapasitas.

## Harga dan Diskon

- Setiap jadwal memiliki `basePrice` dan `price` final.
- Admin/operator mengisi **Harga Dasar Tiket** saat membuat atau mengedit jadwal.
- Template diskon global menyimpan persentase Senin–Minggu.
- Hari diskon ditentukan dari tanggal keberangkatan WITA.
- Rumus:
  ```text
  price = round(basePrice × (100 - discountPercent) / 100)
  ```
- `discountPercent` disimpan pada jadwal sebagai snapshot saat dibuat/diedit.
- Perubahan template tidak mengubah jadwal lama.
- Jadwal auto-generate memakai `basePrice` sumber dan diskon hari target.
- Setelah cron berhasil membuat jadwal berikutnya, jadwal sumber otomatis
  menjadi `autoGenerate=false`; jadwal target tetap `autoGenerate=true`.
- Jika target sudah ada atau pembuatan gagal, status Auto Generate sumber tidak
  diubah.
- Booking, tiket, export, dan dashboard memakai `price` final.
- Persentase valid: 0–99. Harga final harus lebih dari 0.

---

## Status Jadwal

Status jadwal dikelola sepenuhnya otomatis. Tidak ada tombol atau endpoint tutup/buka manual.

| Kondisi | `availabilityStatus` | `closedReason` |
| :--- | :--- | :--- |
| Belum cutoff dan kursi tersedia | `OPEN` | `null` |
| Kursi tersedia habis | `CLOSED` | `AUTO_SOLD_OUT` |
| Sudah melewati cutoff hari keberangkatan | `CLOSED` | `AUTO_CUTOFF` |

Aturan:

- `isActive` selalu mengikuti `availabilityStatus`.
- Status dihitung ulang saat jadwal dibuat/diedit, kursi berubah, daftar jadwal diakses, dan cron harian.
- Jika kursi kembali tersedia sebelum cutoff, jadwal otomatis `OPEN` kembali.
- `MANUAL` hanya dipertahankan sebagai nilai legacy dan tidak dipakai lagi.
- Setiap perubahan status dicatat di `ScheduleHistory` sebagai `AVAILABILITY_CHANGED`.

---

## Staff Verifikasi

- Satu jadwal dapat memiliki banyak `STAFF` melalui `ScheduleStaff`.
- Staff hanya dapat mencari dan memproses booking pada jadwal yang ditugaskan.
- Operator memilih staff saat membuat/mengubah jadwal.
- Migrasi data lama menugaskan semua `STAFF` ke semua jadwal lama.

---

## Perubahan Jadwal

- Operator dapat mengubah bus, rute, waktu, harga, dan kernet selama jadwal
  belum memiliki booking sama sekali.
- Booking `CANCELLED` dan `REFUNDED` tetap dihitung sebagai data booking,
  sehingga jadwal tidak dapat diedit.
- Edit juga ditolak setelah melewati cutoff hari keberangkatan.
- Setiap perubahan dicatat di `ScheduleHistory`.
- Detail jadwal tersedia di `/dasbor/jadwal/[id]` dan menampilkan data jadwal,
  kursi, staff, serta riwayat perubahan.

---

## Penghapusan

- Jadwal yang sudah memiliki booking tidak dapat dihapus.
- Jadwal tanpa booking dapat dihapus selama belum melewati cutoff.
