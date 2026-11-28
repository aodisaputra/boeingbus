# Rencana Integrasi Midtrans QRIS (Mode Sandbox)

Dokumen ini menjelaskan rancangan arsitektur dan spesifikasi teknis untuk mengintegrasikan **Payment Gateway Midtrans** dengan metode pembayaran **QRIS** dalam lingkungan **Sandbox** pada sistem **BoeingBus**.

---

## 🎯 Tujuan & Ruang Lingkup Integrasi

1. **Pembayaran Otomatis**: Menyediakan alur pembayaran digital otomatis sebagai alternatif booking manual.
2. **Feature Flag**: Integrasi dapat dinonaktifkan sementara tanpa menghapus kode:
   ```env
   NEXT_PUBLIC_ENABLE_MIDTRANS_QRIS=false
   ```
   Saat `false`, UI hanya menampilkan **Booking + QRIS Statis** dan server menolak permintaan `paymentMode=midtrans`.
2. **Penerbitan QRIS Dinamis**: Setiap pesanan tiket menghasilkan kode QRIS unik dengan nominal tagihan persis sesuai total biaya tiket.
3. **Penyimpanan Status**: Menyimpan metadata pembayaran pada tabel `Booking` (`paymentMethod: "QRIS"`, `paymentRef: <transaction_id>`).
4. **Masa Berlaku Transaksi**: Menyelaraskan batas waktu bayar Midtrans dengan `expiredAt` pada sistem BoeingBus (**60 menit** default, `PAYMENT_EXPIRY_MINUTES`).

---

## 🏗️ Pilihan Arsitektur Integrasi: Midtrans Core API (Charge API)

Untuk QRIS, pendekatan yang paling fleksibel dan memberikan kendali penuh terhadap antarmuka pengguna (UI) adalah **Midtrans Core API (`/v2/charge`)**:
- Aplikasi dapat langsung memperoleh URL gambar QR Code (`qr_code_url`) atau string raw QR (`qr_string`).
- QRIS dapat ditampilkan langsung di dalam modal/dialog antarmuka BoeingBus tanpa mengalihkan (*redirect*) pengguna keluar dari aplikasi.

> **Catatan**: Alur **QRIS Statis** (tanpa Midtrans) dijelaskan terpisah di [manual-booking-static-qris.md](../business-logic/manual-booking-static-qris.md).

### Alur Kerja Transaksi QRIS (End-to-End):

```mermaid
sequenceDiagram
    autonumber
    actor Customer as Penumpang
    participant Frontend as BoeingBus UI (Next.js)
    participant Backend as Route Handler (/api/bookings)
    participant Midtrans as Midtrans Sandbox API
    participant Simulator as Midtrans QRIS Simulator
    participant Webhook as Webhook Listener (/api/payments/midtrans-webhook)

    Customer->>Frontend: Pilih Jadwal & Isi Form Pemesanan
    Frontend->>Backend: POST /api/bookings (detail penumpang & jadwal)
    Backend->>Midtrans: POST /v2/charge (payment_type: "qris", gross_amount, order_id)
    Midtrans-->>Backend: Kembalikan qr_string / qr_code_url & transaction_id
    Backend-->>Frontend: Response Booking + URL QRIS + Waktu Kadaluarsa
    Frontend->>Customer: Tampilkan QR Code & Countdown Timer
    Customer->>Simulator: Scan QRIS via Simulator Sandbox (Sukses Bayar)
    Simulator->>Midtrans: Proses Settlement
    Midtrans->>Webhook: Kirim HTTP Notification Webhook (transaction_status: settlement)
    Webhook->>Webhook: Validasi Signature Key SHA512
    Webhook->>Backend: Update Booking (PAID; kursi sudah dikunci saat CONFIRMED)
    Frontend->>Customer: Notifikasi Pembayaran Berhasil & E-Ticket Terbit
```

---

## 📡 Spesifikasi Request ke Midtrans Core API

### Endpoint Sandbox:
- **URL**: `https://api.sandbox.midtrans.com/v2/charge`
- **Method**: `POST`
- **Headers**:
  - `Accept`: `application/json`
  - `Content-Type`: `application/json`
  - `Authorization`: `Basic base64(MIDTRANS_SERVER_KEY + ":")`

### Contoh Payload Request:
```json
{
  "payment_type": "qris",
  "transaction_details": {
    "order_id": "BB-482910",
    "gross_amount": 500000
  },
  "customer_details": {
    "first_name": "Ahmad Rizky",
    "phone": "081234567890"
  },
  "item_details": [
    {
      "id": "SCH-1029",
      "price": 250000,
      "quantity": 2,
      "name": "Tiket Bus: Makassar -> Toraja"
    }
  ],
  "qris": {
    "acquirer": "gopay"
  }
}
```

### Contoh Response dari Midtrans:
```json
{
  "status_code": "201",
  "status_message": "Success, QRIS transaction is created",
  "transaction_id": "2d8fca02-e256-4c42-bb62-094e9f783610",
  "order_id": "BB-482910",
  "gross_amount": "500000.00",
  "payment_type": "qris",
  "transaction_time": "2026-10-25 14:00:00",
  "transaction_status": "pending",
  "actions": [
    {
      "name": "generate-qr-code",
      "method": "GET",
      "url": "https://api.sandbox.midtrans.com/v2/qris/2d8fca02-e256-4c42-bb62-094e9f783610/qr-code"
    }
  ],
  "qr_string": "00020101021226670016ID.CO.MIDTRANS5204581453033605802ID5914BOEINGBUS6007MAKASSAR..."
}
```

---

## 🎨 Komponen Antarmuka Pengguna (UI)

Pada halaman pemesanan tiket (`app/(main)/jadwal/[id]/page.tsx`):
1. **Modal / Dialog Pembayaran QRIS**:
   - Menampilkan gambar QR Code dinamis menggunakan `actions[0].url` atau komponen pembaca `qr_string`.
   - Menampilkan nominal tagihan yang harus dibayar.
   - **Countdown Timer**: Menghitung mundur waktu pembayaran yang tersisa sebelum transaksi kedaluwarsa.
2. **Polling / Auto-Check Status**:
   - Frontend melakukan pengecekan berkala (misal tiap 3,5 detik via `POST /api/bookings/status`) untuk mendeteksi perubahan status.
   - Booking Midtrans dibuat melalui transisi `CONFIRMED → PENDING`; kursi dikunci saat `CONFIRMED`.
   - Begitu terdeteksi `PAID`, dialog menampilkan animasi sukses dan mengarahkan pengguna ke halaman e-ticket (`/tiket?code=BB-XXXXXX`).
